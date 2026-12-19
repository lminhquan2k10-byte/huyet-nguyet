// aiBot.js — Bộ não AI Hành vi & Hội thoại Tự nhiên (Huyết Nguyệt)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;

export function foldVietnamese(str = "") {
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export function rankFor(rp = 0) {
  const score = Number(rp) || 0;
  if (score >= 4000) return { tier: 8, name: "Chúa Tể Ma Sói" };
  if (score >= 3500) return { tier: 7, name: "Đại Tư Tế Huyền Bí" };
  if (score >= 3000) return { tier: 6, name: "Thợ Săn Ác Quỷ" };
  if (score >= 2500) return { tier: 5, name: "Lãnh Chúa Bóng Tối" };
  if (score >= 2000) return { tier: 4, name: "Pháp Sư Huyết Nguyệt" };
  if (score >= 1500) return { tier: 3, name: "Kẻ Gác Đền" };
  if (score >= 1000) return { tier: 2, name: "Thợ Săn Bóng Đêm" };
  return { tier: 1, name: "Dân Thường Tập Sự" };
}

export function difficultyForRank(rp = 0) {
  const score = Number(rp) || 0;
  if (score >= 3000) return "nightmare";
  if (score >= 2000) return "hard";
  if (score >= 1000) return "normal";
  return "easy";
}

const BOT_NAMES = [
  "Minh Khôi", "Hoàng Bách", "Tuấn Kiệt", "Gia Huy", "Đức Anh", "Quốc Bảo", "Hải Đăng", "Nhật Minh",
  "Khánh Linh", "Thu Hà", "Phương Anh", "Ngọc Diệp", "Bảo Trâm", "Thanh Trúc", "Tường Vy", "Mai Chi",
  "Anh Thư", "Thảo Vy", "Lan Anh", "Hà My", "Trọng Nghĩa", "Hữu Phước", "Thành Đạt", "Trung Kiên",
  "Văn Toàn", "Quang Hải", "Hoài Nam", "Tấn Tài", "Duy Mạnh", "Tiến Dũng", "Bích Phương", "Ngọc Lan",
  "Hồng Nhung", "Minh Tú", "Đan Trường", "Hoàng Dũng", "Khắc Việt", "Trúc Nhân", "Bảo Anh", "Hương Tràm",
  "Kẻ Lữ Hành", "Người Gác Đêm", "Linh Hồn Lạc", "Bóng Ma Đỏ", "Thợ Săn Cổ", "Kẻ Bí Ẩn", "Mắt Bão", "Sương Mù"
];

export function pickUniqueBotName(usedNames = new Set()) {
  const available = BOT_NAMES.filter((n) => !usedNames.has(n));
  if (available.length > 0) return pick(available);
  const base = pick(BOT_NAMES);
  let suffix = 2;
  while (usedNames.has(`${base} ${suffix}`)) suffix++;
  return `${base} ${suffix}`;
}

const DIFFICULTIES = {
  easy: { memoryWeight: 0.45, persuasionResist: 0.25, speakChance: 0.5, thinkDelayMs: [4500, 9500] },
  normal: { memoryWeight: 0.72, persuasionResist: 0.5, speakChance: 0.68, thinkDelayMs: [4000, 8500] },
  hard: { memoryWeight: 0.9, persuasionResist: 0.72, speakChance: 0.82, thinkDelayMs: [3500, 7500] },
  nightmare: { memoryWeight: 1.0, persuasionResist: 0.88, speakChance: 0.9, thinkDelayMs: [3000, 6800] },
};

const PERSONALITIES = ["analytical", "aggressive", "cautious", "persuasive", "humorous"];

const ROLE_ALIASES = {
  seer: ["tiên tri", "tien tri", "soi"],
  apprentice: ["tiên tri tập sự", "tập sự"],
  aura: ["hào quang", "thầy bói"],
  detective: ["thám tử", "tham tu"],
  guard: ["bảo vệ", "bao ve", "bác sĩ"],
  hunter: ["thợ săn", "tho san"],
  witch: ["phù thủy", "phu thuy"],
  mayor: ["thị trưởng", "thi truong"],
  elder: ["già làng", "gia lang"],
  cupid: ["thần tình yêu", "cupid"],
  watchman: ["gác đêm", "gac dem"],
  priest: ["mục sư", "muc su"],
  medium: ["đồng bóng", "cầu hồn"],
  judge: ["phán xét", "phan xet"],
  blacksmith: ["thợ rèn", "tho ren"],
  pacifist: ["thổi sáo", "hòa bình"],
  insomniac: ["mộng du", "mong du"],
  knight: ["hiệp sĩ", "hiep si"],
  jailer: ["quản ngục", "quan nguc"],
  martyr: ["thế thân", "chịu tội"],
  psychic: ["tâm linh", "tam linh"],
  exorcist: ["trừ tà", "tru ta"],
  messenger: ["đưa tin", "dua tin"],
  tracker: ["hoa tiêu", "theo dõi"],
  villager: ["dân làng", "dan lang", "dân thường", "dân"],
};

const ROLE_LABELS = {
  seer: "Tiên Tri", guard: "Bảo Vệ", witch: "Phù Thủy", hunter: "Thợ Săn",
  detective: "Thám Tử", mayor: "Thị Trưởng", villager: "Dân Làng", elder: "Già Làng",
};

export class AIBot {
  constructor({ id, name = null, difficulty = "normal", personality = null } = {}) {
    this.id = id;
    this.name = name || pickUniqueBotName();
    this.difficulty = DIFFICULTIES[difficulty] ? difficulty : "normal";
    this.cfg = DIFFICULTIES[this.difficulty];
    this.personality = PERSONALITIES.includes(personality) ? personality : pick(PERSONALITIES);
    this.cursor = 0;
    this.suspicion = new Map();
    this.claimedRoles = new Map();
    this.knownIntel = new Map();
    this.voteHistory = [];
    this.chatCooldownUntil = 0;
    this.lastSpokenKey = "";
    this.promisedVote = null;
  }

  ensurePlayer(playerId) {
    if (!playerId || playerId === this.id) return;
    if (!this.suspicion.has(playerId)) this.suspicion.set(playerId, randInt(-8, 12));
  }

  adjustSuspicion(playerId, delta) {
    if (!playerId || playerId === this.id) return;
    this.ensurePlayer(playerId);
    this.suspicion.set(playerId, clamp(this.suspicion.get(playerId) + delta * this.cfg.memoryWeight, -100, 100));
  }

  syncView(view) {
    if (!view) return;
    if (typeof view.cursor === "number") this.cursor = view.cursor;
    for (const p of view.players ?? []) this.ensurePlayer(p.id);
    for (const e of view.events ?? []) {
      if (e.type === "INTEL" && e.data) {
        const { kind, ids = [], value } = e.data;
        if (kind === "inspect" && ids[0]) {
          const isEvil = value === "EVIL" || value === "WOLF";
          this.knownIntel.set(ids[0], isEvil ? "EVIL" : "GOOD");
          this.suspicion.set(ids[0], isEvil ? 95 : -90);
        } else if (kind === "true_inspect" && ids[0]) {
          this.knownIntel.set(ids[0], value);
        } else if (kind === "compare" && ids.length === 2) {
          if (value) {
            const avg = ((this.suspicion.get(ids[0]) ?? 0) + (this.suspicion.get(ids[1]) ?? 0)) / 2;
            this.suspicion.set(ids[0], avg);
            this.suspicion.set(ids[1], avg);
          } else {
            this.adjustSuspicion(ids[0], 22);
            this.adjustSuspicion(ids[1], 22);
          }
        } else if (kind === "spirit" && Array.isArray(ids)) {
          for (const id of ids) this.adjustSuspicion(id, 28);
        }
      } else if (e.type === "DEATH" && e.data) {
        const { id, role, faction } = e.data;
        for (const v of this.voteHistory.filter((x) => x.targetId === id)) {
          if (faction === "VILLAGE") this.adjustSuspicion(v.voterId, 26);
          else if (faction === "WOLVES" || faction === "NEUTRAL") this.adjustSuspicion(v.voterId, -24);
        }
        for (const [claimerId, claimed] of this.claimedRoles.entries()) {
          if (claimerId !== id && claimed === role && !["villager", "wolf"].includes(role)) {
            this.suspicion.set(claimerId, 98);
          }
        }
      } else if (e.type === "VOTE_RESULT" && e.data?.ballots) {
        for (const b of e.data.ballots) {
          this.voteHistory.push({ round: e.data.round ?? 1, voterId: b.voterId, targetId: b.targetId });
        }
      }
    }
  }

  computeTypingDelay(replyText = "", urgent = false) {
    const [minMs, maxMs] = this.cfg.thinkDelayMs;
    const base = randInt(minMs, maxMs);
    const readTime = clamp(replyText.length * 45, 900, 3500);
    return Math.round(urgent ? Math.max(2400, base * 0.65) : base + readTime);
  }

  receive(message, view, nowMs = Date.now()) {
    this.syncView(view);
    if (!message || message.from === this.id || message.notice) return null;
    const { players = [], self, phase } = view;
    if (!self?.alive || !["DAY_DISCUSSION", "DAY_VOTING", "LAST_WORDS"].includes(phase)) return null;

    const text = String(message.text ?? "").trim();
    if (!text) return null;
    const lower = text.toLowerCase();
    const folded = foldVietnamese(text);

    const sender = players.find((p) => p.id === message.from);
    if (!sender || !sender.alive) return null;
    this.ensurePlayer(sender.id);

    const claimedRole = this.#detectClaimedRole(folded);
    if (claimedRole) {
      this.claimedRoles.set(sender.id, claimedRole);
      if (self.role === claimedRole && !["villager", "wolf"].includes(claimedRole)) {
        this.suspicion.set(sender.id, 96);
        if (self.faction === "VILLAGE") {
          const reply = `Khoan đã @${sender.name}! Chính tôi mới là ${ROLE_LABELS[claimedRole] ?? claimedRole} đây, sao bạn lại nhận vơ vai của tôi? Cả làng để ý kỹ #${sender.seat} nhé!`;
          return { text: reply, delayMs: this.computeTypingDelay(reply, true), vote: phase === "DAY_VOTING" ? sender.id : null };
        }
      }
    }

    const mentionedBot = this.#isAddressingMe(folded, self, players);
    const mentionedTarget = this.#findMentionedPlayer(folded, players, [this.id, sender.id]);

    if (!mentionedBot && nowMs < this.chatCooldownUntil) return null;
    if (!mentionedBot && Math.random() > this.cfg.speakChance * 0.55) return null;

    if (mentionedBot && (lower.includes("?") || /nghi sao|thay sao|vai gi|la gi|ai la soi|nghi ai|vote ai/.test(folded))) {
      this.chatCooldownUntil = nowMs + randInt(6000, 11000);
      const reply = this.#answerQuestion(folded, sender, view);
      return { text: reply, delayMs: this.computeTypingDelay(reply, true) };
    }

    if (mentionedTarget && /soi|vote|treo|giet|nghi|kha nghi|tin toi|tin tui|nghe toi/.test(folded)) {
      this.chatCooldownUntil = nowMs + randInt(5500, 10000);
      return this.#evaluatePersuasion(sender, mentionedTarget, claimedRole, folded, view);
    }

    if (mentionedBot && /soi|vote|treo|nghi|im|xao|gia/.test(folded)) {
      this.adjustSuspicion(sender.id, 14);
      this.chatCooldownUntil = nowMs + randInt(5000, 9500);
      const reply = this.#defendSelf(sender, view);
      return { text: reply, delayMs: this.computeTypingDelay(reply, true) };
    }

    if (claimedRole && Math.random() < this.cfg.speakChance) {
      this.chatCooldownUntil = nowMs + randInt(7000, 12500);
      const label = ROLE_LABELS[claimedRole] ?? claimedRole;
      const reply = (this.suspicion.get(sender.id) ?? 0) > 35
        ? `Tôi thấy #${sender.seat} (${sender.name}) giờ mới nhận ${label} hơi muộn, để xem đêm nay kết quả thế nào đã.`
        : `Ghi nhận #${sender.seat} nhận ${label} nhé. Nếu không có ai phản bác thì tạm thời bảo vệ bạn ấy.`;
      return { text: reply, delayMs: this.computeTypingDelay(reply) };
    }

    return null;
  }

  plan(view) {
    this.syncView(view);
    const { phase, phaseId, self, night = 1 } = view;
    if (!self?.alive) return [];
    const moves = [];

    const actions = self.actions ?? [];
    if (actions.length > 0) {
      const action = actions[0];
      if (!action.pools?.length) {
        moves.push({ kind: "action", data: { phaseId, action: action.action, targets: [] }, delayMs: randInt(1200, 3000) });
      } else {
        const targets = [];
        for (const pool of action.pools) {
          const valid = pool.filter((id) => !targets.includes(id));
          if (!valid.length) {
            moves.push({ kind: "action", data: { phaseId, action: "pass", slot: action.slot }, delayMs: 1000 });
            break;
          }
          if (["hunt", "hunt2", "strike", "douse"].includes(action.key)) {
            const keyTarget = valid.find((id) => ["seer", "guard", "witch"].includes(this.claimedRoles.get(id)));
            targets.push(keyTarget || pick(valid));
          } else if (["inspect", "true_inspect", "aura", "track"].includes(action.key)) {
            const unknown = valid.filter((id) => !this.knownIntel.has(id));
            const arr = (unknown.length ? unknown : valid).sort((a, b) => (this.suspicion.get(b) ?? 0) - (this.suspicion.get(a) ?? 0));
            targets.push(arr[0]);
          } else if (action.key === "ward") {
            const seerClaim = valid.find((id) => this.claimedRoles.get(id) === "seer");
            if (seerClaim) targets.push(seerClaim);
            else {
              const trusted = [...valid].sort((a, b) => (this.suspicion.get(a) ?? 0) - (this.suspicion.get(b) ?? 0));
              targets.push(trusted[0]);
            }
          } else {
            targets.push(pick(valid));
          }
        }
        if (targets.length === action.pools.length) {
          moves.push({ kind: "action", data: { phaseId, action: action.action, targets }, delayMs: randInt(1500, 4000) });
        }
      }
    }

    const turnKey = `${night}:${phase}`;
    if (phase === "DAY_DISCUSSION" && self.maySpeakVillage && this.lastSpokenKey !== turnKey) {
      this.lastSpokenKey = turnKey;
      if (Math.random() <= this.cfg.speakChance) {
        const thought = this.#proactiveThought(view);
        if (thought) {
          moves.push({
            kind: "chat",
            data: { phaseId, channel: "village", text: thought },
            delayMs: this.computeTypingDelay(thought),
          });
        }
      }
    }

    if (phase === "DAY_VOTING" && self.canVote) {
      const targetId = this.#decideVote(view);
      moves.push({
        kind: "vote",
        data: { phaseId, targetId },
        delayMs: randInt(2500, 6500),
      });
    }

    return moves;
  }

  #decideVote(view) {
    const { players = [], self } = view;
    if (self.forcedVote) return self.forcedVote;
    const candidates = players.filter((p) => p.alive && p.id !== this.id);
    if (!candidates.length) return null;

    if (this.promisedVote && candidates.some((c) => c.id === this.promisedVote)) {
      if (self.faction !== "WOLVES" || !self.allies?.includes(this.promisedVote)) {
        return this.promisedVote;
      }
    }

    if (self.faction === "WOLVES") {
      const nonWolves = candidates.filter((p) => !self.allies?.includes(p.id));
      if (nonWolves.length) {
        const priority = nonWolves.find((p) => ["seer", "guard", "witch"].includes(this.claimedRoles.get(p.id)));
        return priority ? priority.id : pick(nonWolves).id;
      }
    }

    let best = null;
    let bestScore = -999;
    for (const c of candidates) {
      const jitter = randInt(-10, 10) * (1.1 - this.cfg.memoryWeight);
      const score = (this.suspicion.get(c.id) ?? 0) + jitter;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (bestScore < 12 && this.personality === "cautious") return null;
    return best?.id ?? null;
  }

  #proactiveThought(view) {
    const { players = [], self } = view;
    const aliveOthers = players.filter((p) => p.alive && p.id !== this.id);
    if (!aliveOthers.length) return null;

    if (self.role === "seer" && self.faction === "VILLAGE") {
      for (const [targetId, res] of this.knownIntel.entries()) {
        const target = aliveOthers.find((p) => p.id === targetId);
        if (target && res === "EVIL") {
          return `Mọi người nghe tôi nói! Tôi là Tiên Tri, đêm qua tôi soi #${target.seat} (${target.name}) và ra phe Ác/Sói. Hôm nay dồn phiếu treo cổ #${target.seat} đi!`;
        }
      }
    }

    const ranked = [...aliveOthers].sort((a, b) => (this.suspicion.get(b.id) ?? 0) - (this.suspicion.get(a.id) ?? 0));
    const top = ranked[0];
    const score = this.suspicion.get(top.id) ?? 0;

    if (self.faction === "WOLVES") {
      const nonWolves = aliveOthers.filter((p) => !self.allies?.includes(p.id));
      const target = nonWolves.length ? pick(nonWolves) : top;
      return pick([
        `Đêm qua căng thẳng thật. Tôi để ý #${target.seat} (${target.name}) có vẻ hơi né tránh thảo luận, mọi người thấy sao?`,
        `Theo tôi hôm nay không nên vote bừa, nhưng cá nhân tôi đang hơi cấn thái độ của #${target.seat}.`,
        `Ai có thông tin gì từ đêm qua thì lên tiếng sớm đi, im lặng lâu dễ bị Sói dắt mũi lắm.`,
      ]);
    }

    if (score >= 25) {
      return `Từ nãy giờ quan sát cách phản ứng và bỏ phiếu thì tôi thấy #${top.seat} (${top.name}) đang đáng nghi nhất. Bạn giải thích thử xem?`;
    }

    return pick([
      `Mọi người bình tĩnh phân tích lại diễn biến đêm qua xem ai có biểu hiện lạ không?`,
      `Khoan hãy vội vàng vote, nghe thêm ý kiến từ các ghế khác đã rồi chốt cho chắc.`,
      `Nếu có Tiên Tri hay Thám Tử nào nắm được manh mối thì có thể ra tín hiệu nhẹ cho làng biết nhé.`,
    ]);
  }

  #detectClaimedRole(folded) {
    if (!/(toi la|tui la|minh la|nhan|claim|vai)/.test(folded)) return null;
    for (const [roleId, aliases] of Object.entries(ROLE_ALIASES)) {
      if (aliases.some((alias) => folded.includes(foldVietnamese(alias)))) return roleId;
    }
    return null;
  }

  #isAddressingMe(folded, self, players) {
    const me = players.find((p) => p.id === this.id);
    const myName = foldVietnamese(me?.name ?? this.name);
    if (myName && folded.includes(myName)) return true;
    if (self?.seat && new RegExp(`(?:#|so\s*)${self.seat}(?:\b|\D|$)`).test(folded)) return true;
    return false;
  }

  #findMentionedPlayer(folded, players, excludeIds = []) {
    for (const p of players) {
      if (excludeIds.includes(p.id) || !p.alive) continue;
      if (folded.includes(foldVietnamese(p.name))) return p;
      if (p.seat && new RegExp(`(?:#|so\s*)${p.seat}(?:\b|\D|$)`).test(folded)) return p;
    }
    return null;
  }

  #evaluatePersuasion(sender, target, claimedRole, folded, view) {
    const { self, phase } = view;
    const senderSus = this.suspicion.get(sender.id) ?? 0;
    const targetSus = this.suspicion.get(target.id) ?? 0;

    if (this.knownIntel.get(target.id) === "GOOD" && self.faction === "VILLAGE") {
      this.adjustSuspicion(sender.id, 25);
      const reply = `Không được đâu @${sender.name}! Tôi có cơ sở tin rằng #${target.seat} (${target.name}) không phải Sói. Sao bạn lại cố đẩy #${target.seat} lên giàn treo vậy?`;
      return { text: reply, delayMs: this.computeTypingDelay(reply, true) };
    }

    if (self.faction === "WOLVES" && self.allies?.includes(target.id)) {
      this.adjustSuspicion(sender.id, 15);
      const reply = `Tôi thấy chưa đủ bằng chứng để treo #${target.seat} đâu @${sender.name}, nhỡ treo nhầm vai quan trọng thì làng thiệt lớn đấy.`;
      return { text: reply, delayMs: this.computeTypingDelay(reply) };
    }

    const hasReason = Boolean(claimedRole) || /dem qua|soi|phieu|vote|mau thuan|giai thich|bang chung/.test(folded);
    const score = (targetSus - senderSus * 0.6) + (hasReason ? 26 : 0) + randInt(-10, 18);

    if (score >= 15 * this.cfg.persuasionResist) {
      this.promisedVote = target.id;
      this.adjustSuspicion(target.id, 22);
      this.adjustSuspicion(sender.id, -8);
      const reply = `Lập luận của @${sender.name} nghe có lý đấy. Tôi sẽ đặt niềm tin vào bạn lượt này và hướng phiếu sang #${target.seat} (${target.name})!`;
      return {
        text: reply,
        delayMs: this.computeTypingDelay(reply),
        vote: phase === "DAY_VOTING" ? target.id : null,
      };
    }

    const reply = `Tôi nghe ý kiến của @${sender.name} rồi, nhưng cá nhân tôi vẫn chưa thấy #${target.seat} lộ sơ hở rõ ràng. Bạn có thêm bằng chứng nào thuyết phục hơn không?`;
    return { text: reply, delayMs: this.computeTypingDelay(reply) };
  }

  #answerQuestion(folded, sender, view) {
    const { players = [], self } = view;
    const aliveOthers = players.filter((p) => p.alive && p.id !== this.id);

    if (/vai gi|la gi|chuc nang/.test(folded)) {
      if (self.faction === "WOLVES") {
        return `Tôi chỉ là Dân thường thôi @${sender.name}, đang cố chắp nối dữ liệu từ đầu trận đến giờ để tìm Sói đây.`;
      }
      if (["seer", "guard", "witch", "detective"].includes(self.role) && this.difficulty !== "easy") {
        return `Chưa đến lúc công khai đâu @${sender.name}, lộ sớm đêm nay Sói cắn mất thì ai gánh làng? Cứ tập trung phân tích phiếu bầu đã.`;
      }
      return `Tôi phe Dân nhé @${sender.name}. Quan trọng là hành động và lá phiếu ban ngày chứ nói miệng ai chẳng nhận mình vô tội được.`;
    }

    const ranked = [...aliveOthers].sort((a, b) => (this.suspicion.get(b.id) ?? 0) - (this.suspicion.get(a.id) ?? 0));
    const suspect = ranked[0];
    if (suspect && (this.suspicion.get(suspect.id) ?? 0) > 15) {
      return `Nếu phải chọn ngay lúc này thì tôi đang nghi #${suspect.seat} (${suspect.name}) nhất @${sender.name}, cách #${suspect.seat} phản ứng từ đầu tới giờ khá gượng gạo.`;
    }
    return `Hiện tại dữ kiện vẫn còn khá mờ mịt @${sender.name}, tôi đang theo dõi thêm thái độ của mọi người trước khi chốt phiếu.`;
  }

  #defendSelf(sender, view) {
    const { self } = view;
    if (self.faction === "WOLVES") {
      return `Ơ hay @${sender.name}, tự nhiên quay sang đổ tội cho tôi thế? Tôi không làm gì mờ ám cả, đừng hướng dư luận sai lệch như vậy chứ!`;
    }
    return pick([
      `Bình tĩnh nào @${sender.name}, tôi phe Dân mà! Treo nhầm tôi là đêm nay Sói cười thầm đấy.`,
      `Sao bạn lại nghi tôi thế @${sender.name}? Tôi ít nói vì đang đọc kỹ từng tin nhắn để lọc Sói chứ không phải lẩn tránh đâu.`,
      `Nếu cả làng thực sự không tin thì tôi cũng chịu, nhưng tôi khẳng định tôi đứng về phía Dân Làng nhé @${sender.name}.`,
    ]);
  }
}

export default AIBot;
