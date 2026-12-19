import express from "express";
import { Server } from "socket.io";
import { createServer } from "node:http";
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { Match, PHASE as F, STEP, ROLES } from "./roles.js";
import { AIBot, rankFor, difficultyForRank, foldVietnamese, pickUniqueBotName } from "./aiBot.js";
import { openStore, passwordHash, passwordMatches } from "./storage.js";

const env = process.env;
const PORT = Number(env.PORT || 3000);
const prod = env.NODE_ENV === "production";
const fail = (code) => { throw new Error(code); };
const need = (condition, code) => { if (!condition) fail(code); };
const clean = (value, max) => typeof value === "string" && value.length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)
  ? value.normalize("NFC").trim() : "";
const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const flag = (value) => { need(typeof value === "boolean", "INVALID_FLAG"); return value; };
const own = (obj, key) => typeof key === "string" && Object.hasOwn(obj, key) ? obj[key] : null;
const uid = () => randomUUID();
const now = () => performance.now();
const originTime = Date.now() - now();
const dayKey = () => new Date().toISOString().slice(0, 10);

need(env.SESSION_SECRET?.length >= 32, "SESSION_SECRET_REQUIRED");
const origins = new Set((env.ORIGINS || (prod ? "" :
  `http://localhost:${PORT},http://127.0.0.1:${PORT}`)).split(",").map((x) => x.trim()).filter(Boolean));
need(origins.size > 0 && [...origins].every((x) => {
  const u = new URL(x);
  return u.origin === x && (u.protocol === "https:" || (!prod && u.protocol === "http:"));
}), "INVALID_ORIGINS");
const originOK = (origin) => !origin || origins.has(origin);
const adminHandle = env.ADMIN_HANDLE || "";
const handleOK = (h) => typeof h === "string" && /^[a-z0-9_]{3,24}$/.test(h);
const passOK = (p) => typeof p === "string" && p.length >= 12 && p.length <= 128;
const db = await openStore(env.DB_FILE || "data/database.json");
const user = (id) => db.read((d) => own(d.users, id));
const byHandle = (h) => db.read((d) => own(d.users, d.handles[`h:${h}`]));
const isAdmin = (u) => u?.admin === true && u.handle === adminHandle;
const publicUser = (u) => ({
  id: u.id, name: u.name, handle: u.handle, rp: u.rp, gold: u.gold,
  rank: rankFor(u.rp), admin: isAdmin(u), items: u.items, history: u.history,
});
const account = (handle, name, pass, admin = false) => ({
  id: uid(), handle, name, pass, admin, banned: false, version: 1,
  rp: 0, gold: 0, items: [], history: [], soloDay: "", soloUsed: 0,
});

if (adminHandle || env.ADMIN_PASSWORD) {
  need(handleOK(adminHandle) && passOK(env.ADMIN_PASSWORD) && env.ADMIN_PASSWORD.length >= 16,
    "INVALID_ADMIN_CONFIG");
  const old = byHandle(adminHandle);
  need(!old || old.admin, "ADMIN_HANDLE_ALREADY_TAKEN");
  if (!old || !(await passwordMatches(env.ADMIN_PASSWORD, old.pass))) {
    const pass = await passwordHash(env.ADMIN_PASSWORD);
    await db.edit((d) => {
      const u = old ? { ...old, pass, version: old.version + 1 } :
        account(adminHandle, "Trọng tài Huyết Nguyệt", pass, true);
      d.users[u.id] = u;
      d.handles[`h:${adminHandle}`] = u.id;
    });
  }
}

const TTL = 14 * 86400;
const sign = (text) => createHmac("sha256", env.SESSION_SECRET).update(text).digest("base64url");
const equal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const cookies = { httpOnly: true, secure: prod, sameSite: prod && env.CROSS_SITE === "1" ? "none" : "lax", path: "/" };

function session(req) {
  const token = /(?:^|;\s*)hn=([^;]*)/.exec(req.headers.cookie ?? "")?.[1] ?? "";
  const parts = /^([a-f0-9-]{36})\.(\d{1,12})\.(\d{1,10})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!parts) return null;
  const [, id, exp, version, signature] = parts;
  if (+exp <= Math.floor(Date.now() / 1000) || !equal(signature, sign(`${id}.${exp}.${version}`))) return null;
  const u = user(id);
  return u && !u.banned && u.version === +version ? u : null;
}

function setSession(res, u) {
  const payload = `${u.id}.${Math.floor(Date.now() / 1000) + TTL}.${u.version}`;
  res.cookie("hn", `${payload}.${sign(payload)}`, { ...cookies, maxAge: TTL * 1000 });
}

const rates = new Map();
function quota(key, max, ms) {
  const t = now();
  let b = rates.get(key);
  if (!b || t >= b.until) {
    need(rates.size < 15000 || rates.has(key), "RATE_LIMIT");
    rates.set(key, b = { n: 0, until: t + ms });
  }
  need(++b.n <= max, "RATE_LIMIT");
}

const app = express();
app.disable("x-powered-by");
if (int(Number(env.TRUST_PROXY_HOPS), 1, 5)) app.set("trust proxy", Number(env.TRUST_PROXY_HOPS));
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (!originOK(origin)) return res.status(403).json({ ok: false, error: "ORIGIN_DENIED" });
  if (origin) {
    res.vary("Origin");
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Access-Control-Allow-Credentials", "true");
    res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
  }
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "same-origin");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use("/api", express.json({ limit: "8kb" }));
app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
app.get("/healthz", (_req, res) => res.json({ ok: true }));

const server = createServer(app);
const io = new Server(server, {
  cors: { origin: [...origins], credentials: true, methods: ["GET", "POST"] },
  allowRequest: (req, done) => done(null, originOK(req.headers.origin) && Boolean(session(req))),
  maxHttpBufferSize: 48 * 1024,
});

const sockets = new Map();
const rooms = new Map();
const location = new Map();
let voiceEpoch = 0;
let scryptJobs = 0;

function apiError(e) {
  const code = e?.message;
  if (/^[A-Z][A-Z0-9_]{2,55}$/.test(code ?? "")) return code;
  console.error(e);
  return "INTERNAL_ERROR";
}

const api = (fn) => async (req, res) => {
  try { res.json({ ok: true, data: await fn(req, res) }); }
  catch (e) {
    const code = apiError(e);
    const status = code === "UNAUTHENTICATED" || code === "INVALID_LOGIN" ? 401 :
      code === "RATE_LIMIT" ? 429 : code === "INTERNAL_ERROR" ? 500 : 400;
    res.status(status).json({ ok: false, error: code });
  }
};
const auth = (req) => session(req) ?? fail("UNAUTHENTICATED");

async function login(req, res, register) {
  quota(`auth:${req.ip}`, 10, 60_000);
  const h = typeof req.body?.handle === "string" ? req.body.handle.trim().toLowerCase() : "";
  const p = req.body?.password;
  need(handleOK(h) && passOK(p), "INVALID_CREDENTIALS");
  const name = clean(req.body?.name ?? h, 32);
  need(!register || (name && !/[\r\n\t]/u.test(name) && h !== adminHandle), "INVALID_ACCOUNT");
  need(scryptJobs < 24, "RATE_LIMIT");
  scryptJobs++;
  try {
    let u = byHandle(h);
    if (register) {
      need(!u, "HANDLE_TAKEN");
      const pass = await passwordHash(p);
      u = await db.edit((d) => {
        need(!Object.hasOwn(d.handles, `h:${h}`), "HANDLE_TAKEN");
        const made = account(h, name, pass);
        d.users[made.id] = made;
        d.handles[`h:${h}`] = made.id;
        return made;
      });
    } else {
      need(await passwordMatches(p, u?.pass) && !u.banned, "INVALID_LOGIN");
      u = user(u.id);
      need(u && !u.banned, "INVALID_LOGIN");
    }
    setSession(res, u);
    return publicUser(u);
  } finally { scryptJobs--; }
}

app.get("/api/roles", api(() => ROLES));
app.post("/api/register", api((q, s) => login(q, s, true)));
app.post("/api/login", api((q, s) => login(q, s, false)));
app.get("/api/me", api((q) => publicUser(auth(q))));
app.post("/api/logout", api(async (q, s) => {
  const u = auth(q);
  await db.edit((d) => { d.users[u.id].version++; });
  sockets.get(u.id)?.disconnect(true);
  s.clearCookie("hn", cookies);
  return null;
}));
app.get("/api/leaderboard", api(() => db.read((d) => Object.values(d.users)
  .filter((u) => !u.banned && !u.admin)
  .sort((a, b) => b.rp - a.rp || a.id.localeCompare(b.id)).slice(0, 100)
  .map((u, i) => ({ place: i + 1, id: u.id, name: u.name, rp: u.rp, rank: rankFor(u.rp).name })))));

const SHOP = Object.freeze({
  ember_frame: { name: "Khung Tro Hồng", type: "frame", cost: 60 },
  stone_grave: { name: "Bia Đá Huyền Vũ", type: "grave", cost: 80 },
  moon_title: { name: "Kẻ Đi Qua Huyết Nguyệt", type: "title", cost: 120 },
});
app.get("/api/shop", api(() => SHOP));
app.post("/api/shop/buy", api(async (req) => {
  const u = auth(req);
  quota(`shop:${u.id}`, 8, 60_000);
  const key = req.body?.item;
  const item = own(SHOP, key);
  need(item, "UNKNOWN_ITEM");
  return db.edit((d) => {
    const current = d.users[u.id];
    need(!current.banned && current.version === u.version, "UNAUTHENTICATED");
    need(!current.items.includes(key), "ALREADY_OWNED");
    need(current.gold >= item.cost, "NOT_ENOUGH_GOLD");
    current.gold -= item.cost;
    current.items.push(key);
    return publicUser(current);
  });
}));
app.use(express.static(fileURLToPath(new URL("./public", import.meta.url)), { dotfiles: "deny" }));
app.use((error, _req, res, _next) => {
  if (error.type === "entity.too.large") return res.status(413).json({ ok: false, error: "BODY_TOO_LARGE" });
  if (error.type === "entity.parse.failed") return res.status(400).json({ ok: false, error: "INVALID_JSON" });
  res.status(500).json({ ok: false, error: apiError(error) });
});

class RefereeMatch extends Match {
  kill(batch, p, cause, pack = false) {
    if (p?.alive && p.id === this.immortalId) {
      this.event("REFEREE_SHIELD", { id: p.id, cause });
      return;
    }
    super.kill(batch, p, cause, pack);
  }

  tally() {
    const v = super.tally();
    if (this.adjustment?.phaseId !== this.phaseId) return v;
    const totals = new Map(v.totals.map((x) => [x.id, x.count]));
    const changes = [];
    for (const [id, delta] of this.adjustment.values) {
      if (!this.byId.get(id)?.alive) continue;
      changes.push({ id, delta });
      totals.set(id, Math.max(0, (totals.get(id) ?? 0) + delta));
    }
    return { ...v, changes, totals: [...totals].filter(([, count]) => count > 0)
      .map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count ||
        this.byId.get(a.id).seat - this.byId.get(b.id).seat) };
  }
}

const DIFF = new Set(["easy", "normal", "hard", "nightmare"]);
const SIZES = { night: [25, 45, 35], discussion: [60, 150, 90], voting: [25, 40, 30] };
const CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function options(input = {}) {
  const { max = 12, listed = true, preset = "classic", deck = null, uniqueSpecials = true } = input;
  need(int(max, 5, 30) && typeof listed === "boolean" && typeof uniqueSpecials === "boolean" &&
    ["classic", "blood_moon"].includes(preset), "INVALID_ROOM_OPTIONS");
  need(deck === null || (Array.isArray(deck) && int(deck.length, 5, max) &&
    deck.every((key) => own(ROLES, key))), "INVALID_DECK");
  const out = { max, listed, preset, deck, uniqueSpecials };
  for (const [key, [lo, hi, normal]] of Object.entries(SIZES)) {
    out[key] = input[key] ?? normal;
    need(int(out[key], lo, hi), "INVALID_PHASE_DURATION");
  }
  return out;
}

function presetDeck(n, preset) {
  const wolves = ["wolf", "wolf_seer", "wolf_mage", "wolf_young", "wolf_hidden", "wolf_silence"];
  const deck = Array.from({ length: Math.max(1, Math.floor(n / 4)) }, (_, i) => wolves[i] ?? "wolf");
  if (preset === "blood_moon" && n >= 8) deck.push("serial");
  if (preset === "blood_moon" && n >= 13) deck.push("cupid", "arsonist");
  const village = ["seer", "guard", "hunter", "witch", "elder", "aura", "tracker", "jailer"];
  deck.push(...village.slice(0, Math.min(n - deck.length, Math.floor(n / 2))));
  return deck.concat(Array(n - deck.length).fill("villager"));
}

function roomView(r) {
  return { code: r.code, owner: r.owner, mode: r.mode, sandbox: r.sandbox, options: r.options,
    playing: Boolean(r.game), members: [...r.members.values()].map((p) => ({
      ...p, online: p.bot || sockets.has(p.id),
    })) };
}
function roomEmit(r, event, data) {
  for (const id of r.members.keys()) sockets.get(id)?.emit(event, data);
}
const lobbyUpdate = (r) => roomEmit(r, "room:update", roomView(r));
const roomOf = (id) => rooms.get(location.get(id));

function clearBotTimers(r) {
  if (!r?.botTimers) return;
  for (const timer of r.botTimers) clearTimeout(timer);
  r.botTimers.clear();
}

function scheduleBotTask(r, phaseId, delayMs, fn) {
  if (!r.botTimers) r.botTimers = new Set();
  const wait = Math.max(1200, Number(delayMs) || 2500);
  const timer = setTimeout(() => {
    r.botTimers.delete(timer);
    if (rooms.get(r.code) !== r || !r.game || r.game.phaseId !== phaseId || r.frozen !== null) return;
    botTry(fn);
  }, wait);
  r.botTimers.add(timer);
}

function closeRoom(r, reason) {
  clearTimeout(r.timeout);
  clearBotTimers(r);
  roomEmit(r, "room:closed", { code: r.code, reason });
  for (const id of r.members.keys()) if (location.get(id) === r.code) location.delete(id);
  rooms.delete(r.code);
}

function addMember(r, u) {
  r.members.set(u.id, { id: u.id, name: u.name, bot: false });
  location.set(u.id, r.code);
  lobbyUpdate(r);
}

function addBot(r, difficulty) {
  need(DIFF.has(difficulty) && r.members.size < r.options.max, "CANNOT_ADD_BOT");
  const id = `bot_${randomBytes(8).toString("hex")}`;
  const usedNames = new Set([...r.members.values()].map((m) => m.name));
  const botName = pickUniqueBotName(usedNames);
  r.members.set(id, { id, name: botName, bot: true, difficulty });
  return id;
}

function removeMember(r, id, kicked = false) {
  if (!r.members.has(id)) return;
  if (kicked) {
    r.ejected.add(id);
    if (r.game?.phase !== F.ENDED) r.noRewards = true;
    sockets.get(id)?.emit("room:closed", { code: r.code, reason: "REMOVED_BY_MODERATOR" });
  }
  r.members.delete(id);
  location.delete(id);
  sockets.get(id)?.data && (sockets.get(id).data.voice = false);
  const humans = [...r.members.values()].filter((p) => !p.bot);
  if (!r.game && !humans.length) return closeRoom(r, "EMPTY_ROOM");
  if (r.owner === id) r.owner = humans[0]?.id ?? null;
  lobbyUpdate(r);
  voiceUpdate(r, true);
}

function remaining(r) {
  return r.frozen ?? (r.due === null ? 0 : Math.max(0, r.due - now()));
}

function clockView(r) {
  const ms = Math.ceil(remaining(r));
  return {
    matchId: r.matchId, phase: r.game.phase, phaseId: r.game.phaseId, step: r.game.step,
    now: Math.floor(originTime + now()), deadlineAt: r.due === null || r.frozen !== null ?
      null : Math.ceil(originTime + r.due), totalMs: r.duration, remainingMs: ms,
    seconds: Math.ceil(ms / 1000), frozen: r.frozen !== null,
  };
}
function tick(r) {
  r.nextTick = now() + 1000;
  roomEmit(r, "timer_tick", clockView(r));
}
function duration(r) {
  const p = r.game.phase;
  if (p === F.NIGHT) return (r.game.step === STEP.PLAN ? r.options.night - 8 : 8) * 1000;
  const s = { LOBBY_COUNTDOWN: 5, ROLE_REVEAL: 8, MORNING_REPORT: 8, LAST_WORDS: 15, EXECUTION: 5,
    DAY_DISCUSSION: r.options.discussion, DAY_VOTING: r.options.voting, ENDED: 0 };
  return s[p] * 1000;
}
function arm(r) {
  clearTimeout(r.timeout);
  if (r.due === null || r.frozen !== null) return;
  const phaseId = r.game.phaseId;
  r.timeout = setTimeout(() => {
    if (rooms.get(r.code) !== r || r.game.phaseId !== phaseId) return;
    if (!expire(r)) arm(r);
  }, Math.max(1, Math.ceil(r.due - now())));
}
function expire(r) {
  if (!r?.game || r.due === null || r.frozen !== null || now() < r.due) return false;
  r.game.advance(r.game.phaseId);
  phaseChanged(r);
  return true;
}
function shorten(r) {
  if (r.frozen === null && r.game.phase === F.NIGHT && r.due - now() > 3000 && r.game.nightReady()) {
    r.due = now() + 3000;
    arm(r);
    return true;
  }
  return false;
}
function personalState(r, s) {
  if (!r.game || !s) return;
  const after = s.data.matchId === r.matchId ? s.data.cursor : 0;
  const v = r.game.viewFor(s.data.id, after);
  s.data.matchId = r.matchId;
  s.data.cursor = v.cursor;
  s.emit("game:state", { matchId: r.matchId, ...v });
}
function allStates(r) {
  r.dirty = false;
  for (const id of r.members.keys()) personalState(r, sockets.get(id));
}
function phaseChanged(r) {
  clearBotTimers(r);
  r.frozen = null;
  r.duration = duration(r);
  r.due = r.duration ? now() + r.duration : null;
  r.chat.length = 0;
  r.turns.clear();
  let stagger = 0;
  for (const id of r.brains.keys()) {
    stagger += randomInt(1400, 3200);
    const maxDelay = Math.max(1500, r.duration - 2500);
    r.turns.set(id, now() + Math.min(maxDelay, stagger));
  }
  allStates(r);
  voiceUpdate(r, true);
  arm(r);
  shorten(r);
  tick(r);
  if (r.game.phase === F.ENDED) {
    r.endedAt = now();
    settle(r);
  }
}

function start(r, u) {
  need(!r.game && r.owner === u.id, "HOST_ONLY");
  if (r.mode === "solo_ranked") {
    while (r.members.size < 7) addBot(r, difficultyForRank(u.rp));
  }
  const players = [...r.members.values()];
  const deck = r.mode === "solo_ranked" ?
    ["wolf", "wolf_mage", "seer", "guard", "hunter", "villager", "villager"] :
    r.options.deck ?? presetDeck(players.length, r.options.preset);
  need(players.length >= 5 && deck.length === players.length, "DECK_PLAYER_MISMATCH");
  r.game = new RefereeMatch({ players, deck, uniqueSpecials: r.options.uniqueSpecials });
  r.matchId = uid();
  r.brains = new Map(players.filter((p) => p.bot).map((p) =>
    [p.id, new AIBot({ id: p.id, name: p.name, difficulty: p.difficulty })]));
  r.activity = new Map(players.map((p) => [p.id, new Set()]));
  lobbyUpdate(r);
  phaseChanged(r);
}

function apply(r, id, kind, data) {
  expire(r);
  const m = r.game;
  need(m, "NO_MATCH");
  need(r.frozen === null || kind === "will", "TIMER_FROZEN");
  const phaseId = m.phaseId;
  if (kind === "action") m.submit(id, data);
  else if (kind === "vote") m.castVote(id, data);
  else if (kind === "early") m.earlyVote(id, data);
  else if (kind === "will") m.setWill(id, data);
  else fail("INVALID_GAME_COMMAND");
  if (kind === "vote" && data.targetId || kind === "action" && data.action !== "pass" && data.action !== "aim") {
    r.activity.get(id)?.add(phaseId);
  }
  if (m.phaseId !== phaseId) phaseChanged(r);
  else if (kind === "will" || m.phase === F.NIGHT || data.action === "aim") {
    personalState(r, sockets.get(id));
    if (shorten(r)) tick(r);
  } else if (kind === "vote" && m.day.shadow) {
    personalState(r, sockets.get(id));
    r.dirty = true;
  } else {
    allStates(r);
    voiceUpdate(r);
  }
}

const QUICK = Object.freeze({
  claim: "Xin khai vai và giải thích hành động đêm qua.",
  wait: "Khoan bỏ phiếu, tôi muốn nghe thêm một lời khai.",
  agree: "Tôi đồng ý với hướng điều tra này.",
  defend: "Cho tôi một lượt để biện hộ.",
});
const EMOTES = Object.freeze({ moon: "🌙", eye: "👁️", skull: "💀", shield: "🛡️", flame: "🔥" });
const regexEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function tags(text, roster, recipients) {
  const names = roster.map((p) => foldVietnamese(p.name));
  const folded = foldVietnamese(text);
  return roster.filter((p, i) => {
    if (!recipients.includes(p.id)) return false;
    const name = names[i];
    const parts = names.indexOf(name) === names.lastIndexOf(name) ? `|${regexEscape(name)}` : "";
    return new RegExp(`@(?:${p.seat}${parts})(?![\\p{L}\\p{N}_])`, "u").test(folded);
  }).map((p) => p.id);
}

function chat(r, id, d, react = true) {
  expire(r);
  const m = r.game;
  need(m && m.phaseId === d.phaseId, "STALE_PHASE");
  need(!r.chatMuted.has(id), "CHAT_MUTED");
  const channel = d.channel;
  const peer = d.peerId ?? null;
  const recipients = m.chatRecipients(id, channel, peer);
  need(recipients.length > 0, "CHAT_NOT_ALLOWED");
  const text = d.quick != null ? own(QUICK, d.quick) :
    d.emote != null ? own(EMOTES, d.emote) : clean(d.text, 400);
  need(text && !/^\/godmode\b/i.test(text), "INVALID_CHAT");
  let reply = null;
  if (d.replyTo != null) {
    const parent = r.chat.find((x) => x.message.id === d.replyTo);
    need(parent && parent.message.channel === channel && recipients.every((p) => parent.to.includes(p)),
      "REPLY_NOT_VISIBLE");
    reply = { id: parent.message.id, from: parent.message.from, text: parent.message.text };
  }
  const message = { id: uid(), matchId: r.matchId, phaseId: m.phaseId, at: Date.now(), from: id,
    channel, peerId: channel === "whisper" || channel === "jail" ? peer : null,
    text, emote: d.emote != null && d.quick == null ? d.emote : null,
    tags: tags(text, m.players, recipients), reply };
  r.chat.push({ message, to: recipients });
  if (r.chat.length > 160) r.chat.shift();
  for (const target of recipients) sockets.get(target)?.emit("chat:message", message);
  if (channel === "whisper") {
    for (const p of m.living()) sockets.get(p.id)?.emit("chat:notice", {
      kind: "WHISPER_STARTED", from: id, to: peer, phaseId: m.phaseId,
    });
  }

  if (react) {
    const currentPhaseId = m.phaseId;
    let replyStagger = 0;
    for (const target of recipients) {
      const brain = r.brains.get(target);
      if (!brain || r.chatMuted.has(target) || m.phaseId !== currentPhaseId) continue;
      const response = brain.receive(message, m.viewFor(target, brain.cursor), Date.now());
      if (!response) continue;
      const thinkMs = (response.delayMs ?? randomInt(3200, 7500)) + replyStagger;
      replyStagger += randomInt(1800, 3500);
      scheduleBotTask(r, currentPhaseId, thinkMs, () => {
        if (response.text) {
          chat(r, target, {
            phaseId: currentPhaseId, channel, peerId: id, replyTo: message.id, text: response.text,
          }, false);
        }
        if (response.vote && r.frozen === null) {
          apply(r, target, "vote", { phaseId: currentPhaseId, targetId: response.vote });
        }
      });
    }
  }
  return { id: message.id };
}

function voiceUpdate(r, force = false) {
  const m = r.game;
  if (!m) return;
  const map = new Map();
  for (const id of r.members.keys()) {
    const s = sockets.get(id);
    const p = m.byId.get(id);
    if (!s?.data.voice || !p || [F.LOBBY_COUNTDOWN, F.ROLE_REVEAL, F.ENDED].includes(m.phase)) continue;
    let group = null;
    if (!p.alive) group = "ghost";
    else if (m.phase === F.NIGHT && m.chatRecipients(id, "wolf").length) group = "wolf";
    else if ([F.DAY_DISCUSSION, F.DAY_VOTING, F.LAST_WORDS].includes(m.phase)) group = "village";
    if (!group) continue;
    map.set(id, { group, send: !r.micMuted.has(id) && (group !== "village" || m.maySpeakVillage(p)) });
  }
  const signature = JSON.stringify([...map]);
  if (!force && r.voiceSignature === signature) return;
  r.voiceSignature = signature;
  r.voiceMap = map;
  r.voiceEpoch = ++voiceEpoch;
  for (const id of r.members.keys()) {
    const me = map.get(id);
    const peers = me ? [...map].filter(([other, q]) =>
      other !== id && q.group === me.group && (q.send || me.send))
      .map(([peerId, q]) => ({ id: peerId, send: q.send })) : [];
    sockets.get(id)?.emit("voice:state", { matchId: r.matchId, epoch: r.voiceEpoch,
      group: me?.group ?? null, send: me?.send ?? false, peers });
  }
}

function iceConfig(id) {
  const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];
  let expiresAt = null;
  if (env.TURN_URL && env.TURN_SECRET) {
    const expiry = Math.floor(Date.now() / 1000) + 3600;
    const username = `${expiry}:${id}`;
    const credential = createHmac("sha1", env.TURN_SECRET).update(username).digest("base64");
    iceServers.push({ urls: env.TURN_URL, username, credential });
    expiresAt = expiry * 1000;
  }
  return { iceServers, expiresAt };
}

function signal(r, id, d) {
  need(d.matchId === r.matchId && d.epoch === r.voiceEpoch, "STALE_VOICE_EPOCH");
  const a = r.voiceMap?.get(id);
  const b = r.voiceMap?.get(d.to);
  need(id !== d.to && a && b && a.group === b.group && (a.send || b.send) &&
    sockets.has(d.to), "SIGNAL_NOT_ALLOWED");
  const packet = { from: id, matchId: r.matchId, epoch: r.voiceEpoch };
  if (d.description != null && !Object.hasOwn(d, "candidate")) {
    const { type, sdp } = d.description;
    need(["offer", "answer"].includes(type) && typeof sdp === "string" && sdp.length <= 28_000, "INVALID_SDP");
    packet.description = { type, sdp };
  } else {
    need(d.description == null && Object.hasOwn(d, "candidate"), "INVALID_ICE");
    const c = d.candidate;
    if (c === null) packet.candidate = null;
    else {
      need(typeof c?.candidate === "string" && c.candidate.length <= 2048 &&
        (c.sdpMid == null || typeof c.sdpMid === "string" && c.sdpMid.length <= 64) &&
        (c.sdpMLineIndex == null || int(c.sdpMLineIndex, 0, 32)) &&
        (c.usernameFragment == null || typeof c.usernameFragment === "string" && c.usernameFragment.length <= 256),
        "INVALID_ICE");
      packet.candidate = { candidate: c.candidate, sdpMid: c.sdpMid ?? null,
        sdpMLineIndex: c.sdpMLineIndex ?? null, usernameFragment: c.usernameFragment ?? null };
    }
  }
  sockets.get(d.to).emit("rtc:signal", packet);
}

const clampWallet = (n) => Math.max(0, Math.min(1_000_000, n));
const RECAP = new Set(["DAWN", "DEATH", "REVIVED", "EXECUTION_RESULT", "VOTE_RESULT", "TRIAL_CANCELLED"]);

function settle(r) {
  if (r.saved || r.saving || now() < (r.retryAt ?? 0)) return;
  r.saving = true;
  const m = r.game;
  const winners = new Set(m.result.winnerIds);
  const score = (p) => (winners.has(p.id) ? 8 : 0) + (p.alive ? 2 : 0) +
    Math.min(6, r.activity.get(p.id)?.size ?? 0);
  const candidates = m.players.filter((p) => (r.activity.get(p.id)?.size ?? 0) > 0);
  const mvp = [...candidates].sort((a, b) => score(b) - score(a) || a.seat - b.seat)[0]?.id ?? null;
  const rewardable = !r.sandbox && !r.noRewards;
  const summary = { matchId: r.matchId, result: m.result, mvp, nights: m.night,
    events: m.log.filter((e) => e.to === null && RECAP.has(e.type)).map(({ type, night, data }) => {
      const { will, ...rest } = data;
      return { type, night, data: rest };
    }) };
  db.edit((d) => {
    const changed = [];
    for (const p of m.players.filter((p) => !p.bot)) {
      const u = own(d.users, p.id);
      if (!u || u.history.some((h) => h.matchId === r.matchId)) continue;
      const before = u.rp;
      const active = (r.activity.get(p.id)?.size ?? 0) >= 2;
      const win = winners.has(p.id);
      const rated = rewardable && active && !u.banned && r.mode === "solo_ranked" && m.result.kind !== "DRAW";
      if (rated) {
        if (u.soloDay !== dayKey()) { u.soloDay = dayKey(); u.soloUsed = 0; }
        if (u.soloUsed < 20) {
          u.soloUsed++;
          u.rp = clampWallet(u.rp + (win ? 28 : -14) + (p.id === mvp ? 6 : 0));
        }
      }
      const gold = rewardable && active && !u.banned ? (win ? 12 : 5) + (p.id === mvp ? 3 : 0) : 0;
      u.gold = clampWallet(u.gold + gold);
      u.history.unshift({ matchId: r.matchId, at: Date.now(), mode: r.mode, role: p.role,
        result: m.result.kind, win, mvp: p.id === mvp, before, rp: u.rp, delta: u.rp - before });
      u.history.length = Math.min(30, u.history.length);
      changed.push(publicUser(u));
    }
    return changed;
  }).then((changed) => {
    r.saved = true;
    r.summary = summary;
    roomEmit(r, "game:summary", summary);
    for (const u of changed) sockets.get(u.id)?.emit("account:update", u);
  }).catch((e) => {
    console.error("Không lưu được tổng kết:", e.message);
    r.retryAt = now() + 10_000;
  }).finally(() => { r.saving = false; });
}

function botTry(fn) {
  try { fn(); } catch (e) {
    if (!["STALE_PHASE", "ACTION_NOT_ALLOWED", "CANNOT_PASS_SLOT", "NOT_ALIVE", "NOT_VOTING",
      "INVALID_BALLOT", "CHAT_NOT_ALLOWED", "CHAT_MUTED", "TIMER_FROZEN"].includes(e.message)) {
      console.error("Bot:", e.message);
    }
  }
}

function runBots(r, t) {
  const m = r.game;
  if (r.frozen !== null || m.phase === F.ENDED) return;
  const phaseId = m.phaseId;
  for (const [id, due] of r.turns) {
    if (m.phaseId !== phaseId) break;
    if (due > t) continue;
    r.turns.delete(id);
    const brain = r.brains.get(id);
    botTry(() => {
      for (const move of brain.plan(m.viewFor(id, brain.cursor))) {
        if (m.phaseId !== phaseId) break;
        const wait = move.delayMs ?? (move.kind === "chat" ? randomInt(3200, 7500) : randomInt(1200, 3200));
        scheduleBotTask(r, phaseId, wait, () => {
          if (move.kind === "chat") chat(r, id, move.data, false);
          else apply(r, id, move.kind, move.data);
        });
      }
    });
  }
}

async function audit(actor, d) {
  const reason = clean(d.reason, 160);
  need(reason, "ADMIN_REASON_REQUIRED");
  await db.edit((state) => {
    state.audit.push({ at: Date.now(), actor: actor.id, op: d.op, reason,
      room: typeof d.room === "string" ? d.room.slice(0, 6) : null,
      target: typeof d.target === "string" ? d.target.slice(0, 48) : null,
      phaseId: Number.isSafeInteger(d.phaseId) ? d.phaseId : null,
      delta: int(d.delta, -100_000, 100_000) ? d.delta : null });
    if (state.audit.length > 2000) state.audit.shift();
  });
}

function pruneSelections(m) {
  for (const [key, row] of m.pending) {
    const options = m.actionsFor(m.byId.get(row.actorId));
    const valid = row.action === "pass" ?
      options.some((a) => a.at === m.step && a.slot === row.slot) :
      options.some((a) => a.action === row.action && a.pools.length === row.targets.length &&
        row.targets.every((id, i) => a.pools[i].includes(id)));
    if (!valid) m.pending.delete(key);
  }
}

async function admin(actor, d) {
  need(isAdmin(actor), "ADMIN_ONLY");
  const op = d.op;
  if (op === "audit") return db.read((s) => s.audit.slice(-100).reverse());
  const moderation = new Set(["delete_room", "kick", "mute_chat", "mute_mic"]);
  const referee = new Set(["inspect", "skip", "freeze", "resume", "role", "kill", "revive", "vote_delta", "immortal"]);
  const global = new Set(["announce", "ban", "wallet"]);
  need(moderation.has(op) || referee.has(op) || global.has(op), "UNKNOWN_ADMIN_COMMAND");
  let r = null;
  if (!global.has(op)) {
    r = rooms.get(d.room);
    need(r, "ROOM_NOT_FOUND");
    expire(r);
    if (referee.has(op)) {
      need(r.sandbox && r.mode === "custom" && r.owner === actor.id && r.game &&
        r.game.phase !== F.ENDED, "SANDBOX_ONLY");
      need(d.phaseId === r.game.phaseId, "STALE_PHASE");
    }
  }

  await audit(actor, d);
  const current = user(actor.id);
  need(isAdmin(current) && !current.banned && current.version === actor.version, "ADMIN_ONLY");
  if (op === "announce") {
    const text = clean(d.text, 250);
    need(text, "INVALID_ANNOUNCEMENT");
    io.emit("admin:announcement", { text, theme: "gold", sound: "village_bell" });
    return null;
  }
  if (op === "wallet" || op === "ban") {
    const u = await db.edit((s) => {
      const target = own(s.users, d.target);
      need(target && !target.admin, "INVALID_MODERATION_TARGET");
      if (op === "ban") {
        target.banned = flag(d.enabled);
        target.version++;
      } else {
        need(int(d.rp, -10_000, 10_000) && int(d.gold, -10_000, 10_000), "INVALID_WALLET_DELTA");
        target.rp = clampWallet(target.rp + d.rp);
        target.gold = clampWallet(target.gold + d.gold);
      }
      return publicUser(target);
    });
    if (op === "ban") {
      if (d.enabled && roomOf(u.id)) removeMember(roomOf(u.id), u.id, true);
      sockets.get(u.id)?.disconnect(true);
    } else sockets.get(u.id)?.emit("account:update", u);
    return u;
  }

  need(rooms.get(r.code) === r, "ROOM_NOT_FOUND");
  if (op === "delete_room") { closeRoom(r, "CLOSED_BY_MODERATOR"); return null; }
  if (moderation.has(op)) {
    need(r.members.has(d.target), "PLAYER_NOT_IN_ROOM");
    if (op === "kick") removeMember(r, d.target, true);
    else {
      const set = op === "mute_chat" ? r.chatMuted : r.micMuted;
      if (flag(d.enabled)) set.add(d.target); else set.delete(d.target);
      if (r.game?.phase !== F.ENDED && r.mode === "solo_ranked") r.noRewards = true;
      sockets.get(d.target)?.emit("admin:restriction", { type: op, enabled: d.enabled });
      voiceUpdate(r, true);
    }
    return null;
  }

  expire(r);
  const m = r.game;
  need(r.owner === actor.id && m.phaseId === d.phaseId, "STALE_PHASE");
  if (op === "inspect") {
    return {
      players: m.players.map((p) => ({ id: p.id, role: p.role, faction: m.side(p), alive: p.alive })),
      pending: [...m.pending.values()].map(({ actorId, action, targets }) => ({ actorId, action, targets })),
    };
  }
  if (op === "freeze" || op === "resume" || op === "skip") {
    if (op === "skip") {
      m.advance(d.phaseId);
      phaseChanged(r);
    } else if (op === "freeze" && r.frozen === null) {
      r.frozen = remaining(r);
      arm(r);
      tick(r);
    } else if (op === "resume" && r.frozen !== null) {
      r.due = now() + r.frozen;
      r.frozen = null;
      arm(r);
      shorten(r);
      tick(r);
    }
    return clockView(r);
  }

  need(m.phase !== F.LOBBY_COUNTDOWN && !(m.phase === F.NIGHT && m.step === STEP.POTIONS),
    "LOCKED_NIGHT_OR_COUNTDOWN");
  const p = m.byId.get(d.target);
  const phaseId = m.phaseId;
  switch (op) {
    case "immortal":
      need(m.byId.get(actor.id)?.alive, "NOT_ALIVE");
      m.immortalId = flag(d.enabled) ? actor.id : null;
      break;
    case "vote_delta": {
      need(m.phase === F.DAY_VOTING && p?.alive && int(d.delta, -30, 30), "INVALID_VOTE_DELTA");
      if (m.adjustment?.phaseId !== phaseId) m.adjustment = { phaseId, values: new Map() };
      const values = m.adjustment.values;
      const value = (values.get(p.id) ?? 0) + d.delta;
      need(int(value, -30, 30), "INVALID_VOTE_DELTA");
      values.set(p.id, value);
      break;
    }
    case "role":
      need(p?.alive && own(ROLES, d.role), "INVALID_ROLE_CHANGE");
      m.day?.jails.delete(p.id);
      m.jails.delete(p.id);
      for (const [key, row] of m.pending) if (row.actorId === p.id) m.pending.delete(key);
      m.changeRole(p, d.role);
      break;
    case "kill": {
      need(p?.alive && ["lightning", "wolf"].includes(d.effect), "INVALID_REFEREE_KILL");
      const batch = { deaths: [], cursor: 0, knights: [] };
      m.kill(batch, p, d.effect === "wolf" ? "REFEREE_CLAW" : "REFEREE_LIGHTNING");
      m.resolveDeaths(batch);
      m.publishDeaths(batch);
      break;
    }
    case "revive":
      need(p && !p.alive, "INVALID_REFEREE_REVIVE");
      p.alive = true;
      m.event("REVIVED", { id: p.id });
      break;
    default: fail("UNKNOWN_ADMIN_COMMAND");
  }

  m.event("REFEREE_CHANGE", { op, target: p?.id ?? null });
  pruneSelections(m);
  if ([F.MORNING_REPORT, F.EXECUTION].includes(m.phase)) m.result = m.outcome();
  if ([F.DAY_DISCUSSION, F.DAY_VOTING, F.LAST_WORDS].includes(m.phase) &&
      ["role", "kill", "revive"].includes(op)) {
    m.result = m.outcome();
    if (m.result) m.end();
  }
  if (m.phaseId !== phaseId) phaseChanged(r);
  else {
    allStates(r);
    voiceUpdate(r);
    if (shorten(r)) tick(r);
  }
  return null;
}

io.use((s, next) => {
  const u = session(s.request);
  if (!u) return next(new Error("UNAUTHENTICATED"));
  s.data.id = u.id;
  s.data.voice = false;
  next();
});

io.on("connection", (s) => {
  const id = s.data.id;
  const previous = sockets.get(id);
  sockets.set(id, s);
  previous?.disconnect(true);

  const activeRoom = () => {
    const r = roomOf(id);
    need(r?.members.has(id), "NOT_IN_ROOM");
    expire(r);
    return r;
  };
  const lobbyOwned = () => {
    const r = activeRoom();
    need(!r.game && r.owner === id, "HOST_LOBBY_ONLY");
    return r;
  };
  const on = (name, handler) => s.on(name, async (data, ack) => {
    if (typeof ack !== "function") return;
    try {
      const u = session(s.request);
      need(u && sockets.get(id) === s, "UNAUTHENTICATED");
      need(data && typeof data === "object" && !Array.isArray(data), "INVALID_PAYLOAD");
      if (name === "rtc:signal") quota(`ice:${id}`, 600, 10_000);
      else quota(`socket:${id}`, 80, 10_000);
      ack({ ok: true, data: (await handler(data, u)) ?? null });
    } catch (e) {
      ack({ ok: false, error: apiError(e) });
    }
  });

  const existing = roomOf(id);
  s.emit("session:ready", { account: publicUser(user(id)), room: existing?.code ?? null, quick: QUICK, emotes: EMOTES });
  if (existing) {
    lobbyUpdate(existing);
    expire(existing);
    if (existing.game) {
      personalState(existing, s);
      s.emit("timer_tick", clockView(existing));
      if (existing.summary) s.emit("game:summary", existing.summary);
      voiceUpdate(existing, true);
    }
  }

  on("room:list", () => [...rooms.values()].filter((r) => r.options.listed && !r.game)
    .map((r) => ({ code: r.code, sandbox: r.sandbox, count: r.members.size, max: r.options.max })));

  on("room:create", (d, u) => {
    need(!roomOf(id) && rooms.size < 128, "CANNOT_CREATE_ROOM");
    quota(`create:${id}`, 6, 60_000);
    const mode = d.mode ?? "custom";
    const sandbox = d.sandbox === true;
    need(["custom", "solo_ranked"].includes(mode) &&
      (!sandbox || mode === "custom" && isAdmin(u)), "INVALID_ROOM_MODE");
    let code;
    do { code = Array.from({ length: 6 }, () => CODE[randomInt(CODE.length)]).join(""); }
    while (rooms.has(code));
    const r = { code, owner: id, mode, sandbox, game: null,
      options: mode === "solo_ranked" ? options({ max: 7, listed: false }) : options(d.options),
      members: new Map(), ejected: new Set(), chatMuted: new Set(), micMuted: new Set(),
      botNumber: 0, frozen: null, due: null, chat: [], turns: new Map(), botTimers: new Set() };
    rooms.set(code, r);
    addMember(r, u);
    return roomView(r);
  });

  on("room:join", (d, u) => {
    const code = typeof d.code === "string" ? d.code.toUpperCase() : "";
    const r = rooms.get(code);
    need(!roomOf(id) && r && !r.game && r.mode === "custom" && !r.ejected.has(id), "CANNOT_JOIN_ROOM");
    need(r.members.size < r.options.max, "ROOM_FULL");
    need(!r.sandbox || d.acceptSandbox === true, "SANDBOX_CONSENT_REQUIRED");
    addMember(r, u);
    return roomView(r);
  });

  on("room:leave", () => {
    const r = activeRoom();
    need(!r.game || r.game.phase === F.ENDED, "SEAT_LOCKED_UNTIL_END");
    removeMember(r, id);
    s.emit("room:left", { code: r.code });
  });

  on("room:config", (d) => {
    const r = lobbyOwned();
    need(r.mode === "custom", "RANKED_FIXED_RULES");
    const configured = options({ ...r.options, ...d });
    need(configured.max >= r.members.size, "CAPACITY_BELOW_ROSTER");
    r.options = configured;
    lobbyUpdate(r);
  });

  on("room:bot", (d) => {
    const r = lobbyOwned();
    need(r.mode === "custom", "RANKED_FIXED_RULES");
    if (d.op === "add") addBot(r, d.difficulty ?? "normal");
    else {
      need(d.op === "remove" && r.members.get(d.id)?.bot, "BOT_NOT_FOUND");
      r.members.delete(d.id);
    }
    lobbyUpdate(r);
  });

  on("room:start", (_d, u) => start(lobbyOwned(), u));
  on("clock:sync", () => ({ now: Math.floor(originTime + now()) }));
  for (const kind of ["action", "vote", "early", "will"]) {
    on(`game:${kind}`, (d) => apply(activeRoom(), id, kind, d));
  }
  on("chat:send", (d) => {
    quota(`chat:${id}`, 6, 10_000);
    return chat(activeRoom(), id, d);
  });
  on("voice:set", (d) => {
    const r = activeRoom();
    need(r.game && r.game.phase !== F.ENDED, "NO_MATCH");
    quota(`voice:${id}`, 5, 10_000);
    s.data.voice = flag(d.enabled);
    voiceUpdate(r, true);
  });
  on("voice:ice", () => {
    need(activeRoom().game && s.data.voice, "VOICE_NOT_ENABLED");
    quota(`turn:${id}`, 8, 60_000);
    return iceConfig(id);
  });
  on("rtc:signal", (d) => signal(activeRoom(), id, d));
  on("admin:do", (d, u) => {
    quota(`admin:${id}`, 15, 60_000);
    return admin(u, d);
  });

  s.on("disconnect", () => {
    if (sockets.get(id) !== s) return;
    sockets.delete(id);
    const r = roomOf(id);
    if (!r) return;
    lobbyUpdate(r);
    voiceUpdate(r, true);
  });
});

let sweepAt = 0;
const loop = setInterval(() => {
  const t = now();
  for (const r of rooms.values()) {
    if (r.game) {
      expire(r);
      runBots(r, t);
      if (r.game.phase !== F.ENDED && r.nextTick <= t) {
        if (r.dirty) allStates(r);
        tick(r);
      }
      if (r.game.phase === F.ENDED) {
        settle(r);
        if (r.saved && t - r.endedAt > 180_000) closeRoom(r, "MATCH_ARCHIVED");
      }
    } else if ([...r.members.values()].some((p) => !p.bot && sockets.has(p.id))) {
      r.emptySince = null;
    } else {
      r.emptySince ??= t;
      if (t - r.emptySince > 600_000) closeRoom(r, "LOBBY_EXPIRED");
    }
  }
  if (t >= sweepAt) {
    sweepAt = t + 15_000;
    for (const [key, bucket] of rates) if (bucket.until <= t) rates.delete(key);
  }
}, 150);

server.listen(PORT, "0.0.0.0", () => console.log(`Huyết Nguyệt đang nghe cổng ${PORT}`));
process.once("SIGTERM", () => {
  clearInterval(loop);
  for (const r of rooms.values()) {
    clearTimeout(r.timeout);
    clearBotTimers(r);
  }
  io.close(() => {});
  db.idle().finally(() => process.exit(0));
  setTimeout(() => process.exit(1), 8000).unref();
});
