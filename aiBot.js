import { PHASE, ROLES, TEAM } from "./roles.js";

const F = PHASE;
const V = TEAM.VILLAGE;
const B = TEAM.WOLVES;
const clamp = (n, min = -100, max = 100) => Math.min(max, Math.max(min, n));
const escapeRE = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ref = "§(\\d{1,2})§";

export function foldVietnamese(value) {
  return String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/đ/g, "d").replace(/[ \t]+/g, " ").trim();
}

const aliases = new Map(Object.entries(ROLES).map(([id, role]) => [foldVietnamese(role.name), id]));
for (const [name, id] of Object.entries({
  dan: "villager", "dan thuong": "villager", "bao ve": "guard", guard: "guard",
  seer: "seer", "tho san": "hunter", hunter: "hunter", "tru ta": "exorcist",
  "dong bong": "medium", "soi thuong": "wolf", "ma soi": "wolf", "thay boi": "aura",
  "thoi sao": "peace_flute", jester: "jester", "ke chan doi": "jester",
})) aliases.set(name, id);
const ROLE_WORD = [...aliases.keys()].sort((a, b) => b.length - a.length).map(escapeRE).join("|");
const roleAtStart = new RegExp(`^(${ROLE_WORD})(?=$|[^\\p{L}\\p{N}])`, "u");
const claimPattern = new RegExp(
  `\\b(?:toi|minh|tao|em|ta)\\s+(?:(?:chinh la|moi la|dang la|nhan vai|choi|la)\\s+)?(${ROLE_WORD})(?=$|[^\\p{L}\\p{N}])`,
  "u",
);

function mentionsAsTokens(text, players) {
  let folded = foldVietnamese(text).replace(/§/g, " ");
  const names = new Map();
  for (const p of players) {
    const name = foldVietnamese(p.name);
    if (!name || /^\d+$/.test(name)) continue;
    names.set(name, names.has(name) ? null : p.seat);
  }
  const usable = [...names.keys()].filter((name) => names.get(name) !== null)
    .sort((a, b) => b.length - a.length);
  if (usable.length) {
    const at = new RegExp(`@(${usable.map(escapeRE).join("|")})(?![\\p{L}\\p{N}_])`, "gu");
    folded = folded.replace(at, (_, name) => `§${names.get(name)}§`);
  }
  const seats = new Set(players.map((p) => p.seat));
  return folded.replace(/(?<![§\p{L}\p{N}_])(?:(so|@)\s*)?(\d{1,2})(?![§\p{L}\p{N}_])/gu,
    (full, prefix, digits, offset, input) => {
      const seat = Number(digits);
      const left = input.slice(0, offset);
      if (!prefix && /\b(?:dem|ngay|luot|phut|giay|phieu)\s*$/u.test(left)) return full;
      return seats.has(seat) ? `§${seat}§` : full;
    });
}

export function parseIntent(text, players, senderId = null) {
  const normalized = mentionsAsTokens(String(text ?? "").slice(0, 400), players);
  const ids = new Map(players.map((p) => [p.seat, p.id]));
  const idOf = (digits) => ids.get(Number(digits)) ?? null;
  const read = (pattern, input = normalized) => [...input.matchAll(new RegExp(pattern, "gu"))];
  const intents = new Set();
  const addressed = new Set();
  const facts = [];
  const accusations = [];
  const votes = [];
  const inquiries = [];
  const mentionIds = [...new Set(read(ref).map((m) => idOf(m[1])).filter(Boolean))];
  let claim = null;
  let fromStart = false;
  let evidence = false;

  const clauses = normalized.match(/[^,;.!?\n]+[?]?/gu) ?? [];
  for (const raw of clauses) {
    const c = raw.trim();
    const negative = /\b(?:dung|khong|chua|ko|ngung|chong)\s+(?:can\\s+)?(?:vote|treo|bo phieu)\b/u.test(c) ||
      /\b(?:dung|khong|chua|ko)\s+can\s+(?:vote|treo|bo phieu)\b/u.test(c);
    const question = /\?|(?:nghi sao|co phai|ai la|ai biet|noi gi)\b/u.test(c);
    const defended = /\b(?:vo toi|khong phai soi|khong la soi|dung vote toi|dung treo toi|dung treo co toi|tin oan)\b/u.test(c) ||
      (negative && /\b(?:toi|minh)\b/u.test(c));
    if (defended) intents.add("DEFEND");
    if (question) intents.add("QUERY");

    const direct = read(`${ref}\\s+(?:oi\\b|tin (?:toi|minh)\\b|nghe (?:toi|minh)\\b|(?:hay )?vote theo\\b|nghi sao\\b)`, c);
    for (const [, digits] of direct) {
      const id = idOf(digits);
      if (id) addressed.add(id);
      if (id && question) inquiries.push(id);
    }

    if (/\b(?:tin (?:toi|minh)|nghe (?:toi|minh)|vote theo|theo phieu|ung ho (?:toi|minh))\b/u.test(c)) {
      intents.add("PERSUADE");
    }
    if (/\b(?:vi|bang chung|doi phieu|mau thuan|bat nhat|hom qua|dem qua|da vote|soi|kiem tra)\b/u.test(c)) {
      evidence = true;
    }
    if (!question) {
      const m = c.match(claimPattern);
      if (m) {
        claim = aliases.get(m[1]);
        fromStart ||= /\b(?:tu dau|dau van|dem dau)\b/u.test(c);
        intents.add("CLAIM_ROLE");
        if (claim === "villager") intents.add("DEFEND");
      }
      if (!negative) {
        for (const [, digits] of read(`\\b(?:vote|bo phieu(?: cho)?|treo co|treo)\\s+${ref}`, c)) {
          const id = idOf(digits);
          if (id) votes.push(id);
        }
      }
      for (const [, digits] of read(`${ref}\\s+(?:la\\s+(?:ma\\s+)?soi\\b|im\\s+the\\b|dang\\s+nghi\\b|noi doi\\b|la\\s+phe\\s+ac\\b)`, c)) {
        const id = idOf(digits);
        if (id) accusations.push(id);
      }
      for (const [, digits, result] of read(`\\b(?:soi|kiem tra)\\s+${ref}\\s+(?:ra|thay la|la|thuoc phe)\\s+([^,;.!?]+)`, c)) {
        const id = idOf(digits);
        if (!id) continue;
        const word = result.trim();
        const roleWord = word.match(roleAtStart)?.[1];
        const exact = roleWord && !["dan", "dan thuong", "dan lang", "ma soi", "soi thuong"].includes(roleWord);
        if (exact) facts.push({ kind: "ROLE", id, role: aliases.get(roleWord) });
        else if (/^(?:dan|thien|tot|vo toi)\b/u.test(word)) facts.push({ kind: "SIDE", id, side: "GOOD" });
        else if (/^(?:ma soi|soi|ac|xau)\b/u.test(word)) facts.push({ kind: "SIDE", id, side: "EVIL" });
      }
      for (const [, who, whom] of read(`${ref}\\s+(?:da|vua)\\s+(?:vote|bo phieu cho)\\s+${ref}`, c)) {
        const id = idOf(who);
        const targetId = idOf(whom);
        if (id && targetId) facts.push({ kind: "VOTE", id, targetId });
      }
    }
  }
  const proposal = votes.find((id) => id !== senderId) ??
    accusations.find((id) => id !== senderId) ??
    facts.find((fact) => fact.kind === "SIDE" && fact.side === "EVIL" && fact.id !== senderId)?.id ?? null;
  if (proposal) intents.add("ACCUSE");
  return {
    intents: [...intents], mentions: mentionIds, addressed: [...addressed], inquiries,
    claim, fromStart, facts, proposal, evidence,
  };
}

export const RANKS = Object.freeze([
  [0, "Dân Thường Tập Sự", "easy"],
  [1000, "Thợ Săn Bóng Đêm", "normal"],
  [1500, "Kẻ Gác Đền", "normal"],
  [2000, "Pháp Sư Huyết Nguyệt", "hard"],
  [2500, "Lãnh Chúa Bóng Tối", "hard"],
  [3000, "Thợ Săn Ác Quỷ", "hard"],
  [3500, "Đại Tư Tế Huyền Bí", "nightmare"],
  [4000, "Chúa Tể Ma Sói", "nightmare"],
].map(([minRP, name, difficulty]) => Object.freeze({ minRP, name, difficulty })));

export function rankFor(rp) {
  const points = typeof rp === "number" && Number.isFinite(rp) ? Math.max(0, rp) : 0;
  return RANKS.findLast((rank) => points >= rank.minRP);
}

export const difficultyForRank = (rp) => rankFor(rp).difficulty;

const DIFFICULTIES = Object.freeze({
  easy:     { noise: 36, evidence: 0.65, social: 1.20, threshold: 12, delay: 6500 },
  normal:   { noise: 21, evidence: 1.00, social: 1.00, threshold: 18, delay: 5000 },
  hard:     { noise: 10, evidence: 1.20, social: 0.86, threshold: 24, delay: 4200 },
  nightmare:{ noise:  4, evidence: 1.45, social: 0.76, threshold: 29, delay: 3800 },
});

const STYLES = Object.freeze({
  serious: {
    accept: "Lập luận có cơ sở. Tôi đổi hướng điều tra.",
    doubt: "Tôi cần đối chiếu sự kiện trước khi đổi ý.",
    lead: "Hãy đối chiếu lượt bỏ phiếu và lời khai.",
  },
  aggressive: {
    accept: "Được. Dồn phiếu vào hướng đó.",
    doubt: "Cho tôi bằng chứng, không phải mệnh lệnh.",
    lead: "Đừng vòng vo. Ai có bằng chứng thì đưa ra.",
  },
  cautious: {
    accept: "Tôi tạm theo, nhưng sẽ đổi nếu có dữ kiện mới.",
    doubt: "Một lời khẳng định chưa đủ. Có gì kiểm chứng được không?",
    lead: "Tôi muốn xét cả khả năng làng đang nhầm.",
  },
  humorous: {
    accept: "Tôi ghi hướng này vào sổ. Mực còn ướt, vẫn sửa được.",
    doubt: "Sổ ghi án của tôi không có mục 'tin vì nghe hay'.",
    lead: "Đến lượt sổ điều tra mở trang mới rồi.",
  },
  manipulative: {
    accept: "Được. Tôi muốn xem ai sẽ phản đối hướng này.",
    doubt: "Tại sao bạn muốn tôi đổi hướng ngay lúc này?",
    lead: "Hãy để mỗi người tự giải thích lựa chọn của họ.",
  },
});

const ROLE_EXPERTS = new Set(["seer", "apprentice", "aura", "detective", "watcher", "tracker"]);
const POWER_TO_ATTACK = new Set([
  "hunt", "hunt2", "strike", "poison", "jail_exec", "plant", "douse",
  "nightmare", "silence", "hex", "cleanse", "holy", "aim",
]);
const PUBLIC_DAY = new Set([F.DAY_DISCUSSION, F.DAY_VOTING, F.LAST_WORDS]);
const MAX_CHAT_MEMORY = 2000;

export class AIBot {
  constructor({ id, difficulty = "normal", personality = null, rng = Math.random } = {}) {
    if (typeof id !== "string" || !Object.hasOwn(DIFFICULTIES, difficulty)) {
      throw new Error("INVALID_BOT");
    }
    const styles = Object.keys(STYLES);
    this.id = id;
    this.rng = rng;
    this.difficulty = DIFFICULTIES[difficulty];
    this.personality = Object.hasOwn(STYLES, personality) ?
      personality : styles[Math.floor(rng() * styles.length)];
    this.style = STYLES[this.personality];
    this.cursor = 0;
    this.trust = new Map();
    this.notes = new Map();
    this.proposals = new Map();
    this.claims = new Map();
    this.memory = { events: [], chat: [], votes: new Map(), deaths: new Map() };
    this.preference = null;
    this.lastReply = -Infinity;
    this.onlyOriginalRole = true;
  }

  trustOf(id) {
    return this.trust.get(id) ?? 0;
  }

  adjust(id, amount) {
    this.trust.set(id, clamp(this.trustOf(id) + amount));
  }

  observe(v) {
    for (const e of v.events) {
      if (e.seq <= this.cursor) continue;
      this.cursor = e.seq;
      this.memory.events.push(e);
      const x = e.data;
      if (e.type === "DEATH") this.memory.deaths.set(x.id, { role: x.role, night: e.night });
      if (e.type === "REVIVED") this.memory.deaths.delete(x.id);
      if (e.type === "ROLE_CHANGED") {
        this.onlyOriginalRole = false;
        this.preference = null;
        this.notes.clear();
      }
      if (e.type === "VOTE_CAST") {
        this.memory.votes.set(`${e.night}:${x.round}:${x.voterId}`, x.targetId);
      }
      if (e.type !== "INTEL" || !x.ids?.length) continue;
      let side = null;
      if (x.kind === "inspect") side = x.value;
      if (x.kind === "true_inspect" && Object.hasOwn(ROLES, x.value)) {
        side = ROLES[x.value].team === V ? "GOOD" : "EVIL";
      }
      if (x.kind === "find_seer" && x.value === "WOLF") side = "EVIL";
      if (side) this.notes.set(x.ids[0], { side, night: e.night, kind: x.kind });
    }
  }

  suspicion(id, v) {
    const note = this.notes.get(id);
    const certainty = note ? Math.max(0.25, 1 - (v.night - note.night) * 0.18) : 0;
    const proof = note ? (note.side === "EVIL" ? 55 : -48) * certainty : 0;
    const publicClaim = this.claims.get(id);
    const conflicts = publicClaim?.contradicted ? 18 : 0;
    const recentTalk = this.memory.chat.some((m) => m.from === id && m.night === v.night);
    return proof * this.difficulty.evidence + conflicts - this.trustOf(id) * 0.5 +
      (!recentTalk && v.night >= 2 ? 6 : 0);
  }

  receive(msg, v, now = Date.now()) {
    this.observe(v);
    if (!v.self?.alive || msg.from === this.id || !msg.from) return null;
    const info = parseIntent(msg.text, v.players, msg.from);
    this.memory.chat.push({ from: msg.from, channel: msg.channel, text: msg.text, night: v.night });
    if (this.memory.chat.length > MAX_CHAT_MEMORY) this.memory.chat.shift();

    const socialChannel = msg.channel === "village" || msg.channel === "whisper";
    if (!socialChannel || !PUBLIC_DAY.has(v.phase) || v.self.muted) return null;
    const canReply = now - this.lastReply >= this.difficulty.delay &&
      (msg.channel === "whisper" || v.self.maySpeakVillage);
    const side = v.self.faction;
    const duplicate = info.claim && info.claim !== "villager" && info.claim === v.self.role;
    const impossibleClaim =
      (info.claim === "seer" ||
        (!info.claim && this.claims.get(msg.from)?.role === "seer")) &&
      info.facts.some((f) => f.kind === "ROLE");
    let verified = 0;
    let contradicted = Boolean(impossibleClaim);

    for (const f of info.facts) {
      if (f.kind === "VOTE") {
        const saved = this.memory.votes.get(`${v.night}:${v.round}:${f.id}`);
        if (saved === f.targetId) verified += 12;
      } else if (f.kind === "ROLE") {
        const dead = this.memory.deaths.get(f.id);
        if (dead?.night === v.night && dead.role === f.role) verified += 8;
        if (dead?.night === v.night && dead.role !== f.role) contradicted = true;
      } else if (f.kind === "SIDE" && this.notes.get(f.id)?.side === f.side) {
        verified += 18;
      }
    }

    if (info.claim) this.claims.set(msg.from, { role: info.claim, contradicted });
    if (info.proposal) this.proposals.set(msg.from, { id: info.proposal, night: v.night });
    if (verified) this.adjust(msg.from, Math.min(12, verified / 2));

    const counter = duplicate && side === V && v.rules.uniqueSpecials &&
      this.onlyOriginalRole && info.fromStart;
    if (counter || contradicted) {
      this.adjust(msg.from, counter ? -38 : -28);
      this.preference = { id: msg.from, night: v.night };
      if (!canReply) return null;
      this.lastReply = now;
      return {
        text: counter
          ? `Tôi nhận ${ROLES[v.self.role].name} từ đầu. Hai lời khai này không thể cùng đúng.`
          : "Chi tiết đó không khớp với dữ kiện tôi có. Bạn kiểm tra lại lời khai đi.",
        vote: v.self.canVote ? msg.from : null,
      };
    }

    const directed = msg.channel === "whisper" || info.addressed.includes(this.id);
    const proposal = this.proposals.get(msg.from);
    const target = info.proposal ?? (directed && proposal?.night === v.night ? proposal.id : null);
    const candidate = v.players.find((p) => p.id === target && p.alive);
    const ally = v.self.allies.includes(target);
    if (candidate && target !== this.id && !ally && (directed || info.intents.includes("ACCUSE"))) {
      const strength = this.trustOf(msg.from) * 0.46 * this.difficulty.social +
        verified * this.difficulty.evidence + this.suspicion(target, v) * 0.32 +
        (directed ? 7 : 0) + (info.evidence ? 3 : 0) +
        (this.rng() - 0.5) * this.difficulty.noise;
      if (strength >= this.difficulty.threshold) {
        this.preference = { id: target, night: v.night };
        if (canReply) this.lastReply = now;
        return {
          text: canReply ? `${this.style.accept} Tôi sẽ xem xét số ${candidate.seat}.` : null,
          vote: v.self.canVote ? target : null,
        };
      }
    }

    if (canReply && directed) {
      this.lastReply = now;
      if (duplicate) return { text: "Ta khai cùng một vai. Bạn nhận vai đó từ lúc nào?" };
      if (info.intents.includes("DEFEND")) return { text: "Bạn có dữ kiện nào để cả làng kiểm chứng không?" };
      return { text: this.style.doubt };
    }
    return null;
  }

  plan(v) {
    this.observe(v);
    const me = v.self;
    if (!me?.alive) return [];
    const players = new Map(v.players.map((p) => [p.id, p]));
    const noise = new Map(v.players.map((p) => [p.id, (this.rng() - 0.5) * this.difficulty.noise]));
    const shy = this.personality === "cautious";
    const hostile = me.faction === B || me.faction === TEAM.VAMPIRES || me.faction?.startsWith("LOVERS:");
    const enemy = (id) => {
      if (id === me.id || me.allies.includes(id)) return -500;
      if (id === me.bounty) return 200;
      const claim = this.claims.get(id)?.role;
      return hostile ? (ROLE_EXPERTS.has(claim) ? 36 : 0) + this.trustOf(id) * 0.15 :
        this.suspicion(id, v);
    };
    const favor = (id) => me.allies.includes(id) || id === me.id ? 38 :
      this.trustOf(id) - this.suspicion(id, v);
    const choose = (pool, score) => [...pool].sort((a, b) =>
      score(b) + noise.get(b) - score(a) - noise.get(a))[0];

    const out = [];
    const add = (kind, data) => out.push({ kind, data: { phaseId: v.phaseId, ...data } });
    const slots = new Map();
    for (const a of me.actions) {
      if (!slots.has(a.slot)) slots.set(a.slot, []);
      slots.get(a.slot).push(a);
    }

    let firstHunt = null;
    for (const [slot, options] of slots) {
      const priority = (a) => {
        if (a.key === "ignite") return 80;
        if (a.key === "poison") return a.pools[0].some((id) => enemy(id) >= 40) ? 55 : -1;
        if (a.key === "save") return a.pools[0].some((id) => favor(id) >= 5) ? 60 : -1;
        if (a.key === "revive") return a.pools[0].length ? 45 : -1;
        if (a.key === "holy") return a.pools[0].some((id) => enemy(id) >= 55) ? 50 : -1;
        if (a.key === "cancel_trial") return me.role === "peace_flute" && enemy(v.nominee) < -15 ? 40 : -1;
        if (a.key === "substitute") return v.nominee && me.allies.includes(v.nominee) ? 45 : -1;
        if (a.key === "reveal") return v.phase === F.DAY_VOTING ? 35 : -1;
        if (a.key === "double_trial" || a.key === "silver" || a.key === "hide_votes") return 25;
        if (a.key === "force_vote") return 30;
        if (a.key === "hunt" || a.key === "convert_pack" || a.key === "rage_pack") return 20;
        if (a.key === "hunt2") return 18;
        if (a.key === "aim") return 15;
        if (a.key === "immortal") return v.night >= 2 ? 22 : -1;
        return 10;
      };
      const picked = [...options].sort((a, b) => priority(b) - priority(a))[0];
      if (!picked || priority(picked) < 0) {
        if (v.phase === F.NIGHT && options.some((a) => a.at === v.step)) {
          add("action", { action: "pass", slot });
        }
        continue;
      }

      if (picked.pools.length === 0) {
        add("action", { action: picked.action, targets: [] });
        continue;
      }

      const scoreFirst = (id) => {
        if (picked.key === "ward" || picked.key === "save" || picked.key === "revive") return favor(id);
        if (picked.key === "bond") return -Math.abs(this.suspicion(id, v));
        if (POWER_TO_ATTACK.has(picked.key) || picked.key === "hunt2" || picked.key === "embrace") {
          return enemy(id) - (id === firstHunt ? 500 : 0);
        }
        return Math.abs(this.suspicion(id, v)) + (this.notes.has(id) ? -25 : 15);
      };
      const first = choose(picked.pools[0], scoreFirst);
      if (!first) continue;
      if (picked.key === "hunt" || picked.key === "convert_pack" || picked.key === "rage_pack") {
        firstHunt = first;
      }
      if (picked.pools.length === 1) {
        add("action", { action: picked.action, targets: [first] });
        continue;
      }
      const secondPool = picked.pools[1].filter((id) => id !== first);
      const second = picked.key === "force_vote"
        ? choose(secondPool, (id) => id === me.id || me.allies.includes(id) ? -500 : enemy(id))
        : choose(secondPool, (id) => Math.abs(this.suspicion(id, v)));
      if (second) add("action", { action: picked.action, targets: [first, second] });
    }

    const others = v.players.filter((p) => p.alive && p.id !== me.id && !me.allies.includes(p.id));
    const pref = this.preference?.night === v.night ? players.get(this.preference.id) : null;
    const focus = (pref?.alive && pref.id !== me.id && !me.allies.includes(pref.id))
      ? pref.id
      : choose(others.map((p) => p.id), enemy);

    if (v.phase === F.DAY_DISCUSSION && me.maySpeakVillage && !me.muted) {
      const target = players.get(focus);
      const knownEvil = [...this.notes].find(([id, n]) => n.side === "EVIL" && players.get(id)?.alive);
      if (knownEvil && !hostile && !shy) {
        const suspect = players.get(knownEvil[0]);
        add("chat", {
          channel: "village",
          text: `Tôi là ${ROLES[me.role].name}, đêm qua kiểm tra số ${suspect.seat} (${suspect.name}) thuộc phe Ác. Cả làng vote số ${suspect.seat}!`,
        });
      } else if (target && (this.suspicion(target.id, v) >= 14 || this.rng() < 0.55)) {
        add("chat", {
          channel: "village",
          text: `${this.style.lead} Hiện tôi đang nghi số ${target.seat} (${target.name}).`,
        });
      }
    }

    if (v.phase === F.DAY_VOTING && me.canVote && !me.forcedVote) {
      const voteTarget = focus && (hostile || this.suspicion(focus, v) >= (shy ? 10 : 4)) ? focus : null;
      add("vote", { targetId: voteTarget });
    }

    return out;
  }
}
