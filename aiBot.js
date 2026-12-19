// aiBot.js — Bộ não AI Hành vi & Hội thoại Tự nhiên (Huyết Nguyệt)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;

// Kho tên nhân vật tiếng Việt & Dark Fantasy tự nhiên (không trùng lặp trong phòng)
const BOT_NAMES = [
  "Minh Khôi", "Hoàng Bách", "Tuấn Kiệt", "Gia Huy", "Đức Anh", "Quốc Bảo", "Hải Đăng", "Nhật Minh",
  "Khánh Linh", "Thu Hà", "Phương Anh", "Ngọc Diệp", "Bảo Trâm", "Thanh Trúc", "Tường Vy", "Mai Chi",
  "Anh Thư", "Thảo Vy", "Lan Anh", "Hà My", "Trọng Nghĩa", "Hữu Phước", "Thành Đạt", "Trung Kiên",
  "Văn Toàn", "Quang Hải", "Hoài Nam", "Tấn Tài", "Duy Mạnh", "Tiến Dũng", "Bích Phương", "Mỹ Tâm",
  "Hồng Nhung", "Cẩm Ly", "Đan Trường", "Lam Trường", "Sơn Tùng", "Hoàng Dũng", "Vũ Cát Tường", "Đen Vâu",
  "Kẻ Lữ Hành", "Người Gác Đêm", "Linh Hồn Lạc", "Bóng Ma Đỏ", "Thợ Săn Cổ", "Kẻ Bí Ẩn", "Mắt Bão", "Sương Mù"
];

const DIFFICULTIES = {
  easy: {
    label: "Dễ — Tập sự",
    memoryWeight: 0.45,
    lieDetection: 0.25,
    persuasionResist: 0.25,
    bluffSkill: 0.2,
    speakChance: 0.45,
    thinkDelayMs: [4500, 9500],
  },
  normal: {
    label: "Trung bình — Dân làng",
    memoryWeight: 0.72,
    lieDetection: 0.55,
    persuasionResist: 0.5,
    bluffSkill: 0.5,
    speakChance: 0.65,
    thinkDelayMs: [4000, 8500],
  },
  hard: {
    label: "Khó — Cao thủ",
    memoryWeight: 0.9,
    lieDetection: 0.82,
    persuasionResist: 0.72,
    bluffSkill: 0.8,
    speakChance: 0.8,
    thinkDelayMs: [3500, 7500],
  },
  nightmare: {
    label: "Ác Mộng — Siêu trí tuệ",
    memoryWeight: 1.0,
    lieDetection: 0.96,
    persuasionResist: 0.88,
    bluffSkill: 0.95,
    speakChance: 0.9,
    thinkDelayMs: [3000, 6800],
  },
};

const PERSONALITIES = [
  "analytical",   // Điềm tĩnh, hay phân tích phiếu bầu & logic
  "aggressive",   // Quyết liệt, hay ép cung & dẫn dắt vote
  "cautious",     // Thận trọng, hay dò hỏi & giữ bài
  "persuasive",   // Khéo léo, giỏi thuyết phục & lấy lòng tin
  "humorous",     // Hài hước, bình luận tự nhiên nhưng vẫn sắc bén
];

const ROLE_ALIASES = {
  seer: ["tiên tri", "tien tri", "soi"],
  apprentice_seer: ["tiên tri tập sự", "tập sự"],
  aura_seer: ["hào quang", "thầy bói"],
  detective: ["thám tử", "tham tu"],
  bodyguard: ["bảo vệ", "bao ve", "bác sĩ"],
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
  warden: ["quản ngục", "quan nguc"],
  martyr: ["thế thân", "chịu tội"],
  psychic: ["tâm linh", "tam linh"],
  exorcist: ["trừ tà", "tru ta"],
  messenger: ["đưa tin", "dua tin"],
  tracker: ["hoa tiêu", "theo dõi"],
  villager: ["dân làng", "dan lang", "dân thường", "dân"],
};

export function pickUniqueBotName(usedNames = new Set()) {
  const available = BOT_NAMES.filter((n) => !usedNames.has(n));
  if (available.length > 0) return pick(available);
  const base = pick(BOT_NAMES);
  let suffix = 2;
  while (usedNames.has(`${base} (${suffix})`)) suffix++;
  return `${base} (${suffix})`;
}

export class BotBrain {
  constructor({ id, name = null, difficulty = "normal", personality = null, usedNames = new Set() } = {}) {
    this.id = id;
    this.name = name || pickUniqueBotName(usedNames);
    this.difficulty = DIFFICULTIES[difficulty] ? difficulty : "normal";
    this.cfg = DIFFICULTIES[this.difficulty];
    this.personality = PERSONALITIES.includes(personality) ? personality : pick(PERSONALITIES);

    // Ma trận nghi ngờ (-100: cực kỳ tin tưởng, +100: chắc chắn là Sói/Ác)
    this.suspicion = new Map();
    // Lưu vai trò mà người chơi khác tự nhận (Claimed Role)
    this.claimedRoles = new Map();
    // Kết quả soi đêm của riêng Bot (nếu Bot là Tiên Tri / Thám Tử / Sói Tiên Tri...)
    this.knownIntel = new Map();
    // Lịch sử hành động & phiếu bầu
    this.voteHistory = [];
    this.chatCooldownUntil = 0;
    this.lastSpokenTurn = -1;
    this.promisedVote = null; // Mục tiêu Bot đã hứa vote theo lời thuyết phục
    this.persuadedBy = null;
  }

  ensurePlayer(playerId) {
    if (!playerId || playerId === this.id) return;
    if (!this.suspicion.has(playerId)) {
      this.suspicion.set(playerId, randInt(-8, 12));
    }
  }

  adjustSuspicion(playerId, delta) {
    if (!playerId || playerId === this.id) return;
    this.ensurePlayer(playerId);
    const next = clamp(this.suspicion.get(playerId) + delta * this.cfg.memoryWeight, -100, 100);
    this.suspicion.set(playerId, next);
  }

  // Ghi nhận sự kiện diễn ra trong ván đấu để suy luận dần qua từng đêm/ngày
  observeEvent(event, context = {}) {
    const { players = [], selfTeam = "VILLAGE" } = context;
    for (const p of players) this.ensurePlayer(p.id);

    if (event.type === "INTEL" && event.data) {
      const { kind, ids = [], value } = event.data;
      if (kind === "inspect" && ids[0]) {
        const isEvil = value === "EVIL" || value === "WOLF";
        this.knownIntel.set(ids[0], isEvil ? "EVIL" : "GOOD");
        this.suspicion.set(ids[0], isEvil ? 95 : -90);
      } else if (kind === "true_inspect" && ids[0]) {
        this.knownIntel.set(ids[0], value);
      } else if (kind === "compare" && ids.length === 2) {
        const same = Boolean(value);
        if (same) {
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
    }

    if (event.type === "DEATH" && event.data) {
      const { id, role, team } = event.data;
      // Kiểm tra xem những người đã vote treo cổ người này trước đó có vote nhầm Dân không
      const recentVotes = this.voteHistory.filter((v) => v.targetId === id);
      for (const v of recentVotes) {
        if (team === "VILLAGE" || role === "seer" || role === "bodyguard") {
          this.adjustSuspicion(v.voterId, 26); // Đẩy dân lên giàn treo -> tăng nghi ngờ
        } else if (team === "WOLVES" || team === "NEUTRAL") {
          this.adjustSuspicion(v.voterId, -24); // Bắt đúng Sói -> tăng độ tin cậy
        }
      }
      // Nếu người chết là Tiên Tri/Bảo Vệ thật, kẻ nào trước đó nhận trùng vai sẽ bị lộ tẩy 100%
      for (const [claimerId, claimed] of this.claimedRoles.entries()) {
        if (claimerId !== id && claimed === role && !["villager", "wolf"].includes(role)) {
          this.suspicion.set(claimerId, 98);
        }
      }
    }

    if (event.type === "VOTE_RESULT" && event.data?.ballots) {
      for (const b of event.data.ballots) {
        this.voteHistory.push({
          round: event.data.round ?? 1,
          voterId: b.voterId,
          targetId: b.targetId,
        });
      }
    }
  }

  // Tính toán độ trễ gõ phím tự nhiên (ms) để Bot nhắn từ từ như người thật đang đọc & gõ
  computeTypingDelay(replyText = "", urgent = false) {
    const [minMs, maxMs] = this.cfg.thinkDelayMs;
    const base = randInt(minMs, maxMs);
    const readTime = clamp(replyText.length * 45, 800, 3200);
    const total = urgent ? Math.max(2200, base * 0.65) : base + readTime;
    return Math.round(total);
  }

  // Phân tích tin nhắn của người chơi, suy luận và trả lời câu hỏi / lời thuyết phục
  respondToChat(message, state) {
    const now = Date.now();
    if (!message || message.from === this.id || message.notice) return null;

    const { players = [], self, phase = "DAY_DISCUSSION" } = state;
    if (!self?.alive || !["DAY_DISCUSSION", "DAY_VOTING", "LAST_WORDS"].includes(phase)) return null;

    const text = String(message.text ?? "").trim();
    if (!text) return null;
    const lower = text.toLowerCase();

    const sender = players.find((p) => p.id === message.from);
    if (!sender || !sender.alive) return null;
    this.ensurePlayer(sender.id);

    // 1. Nhận diện xem người gửi có đang khai vai trò (Claim Role) không
    const claimedRole = this.#detectClaimedRole(lower);
    if (claimedRole) {
      this.claimedRoles.set(sender.id, claimedRole);
      // Nếu người gửi nhận trùng vai với chính Bot -> Bot phát hiện nói dối ngay!
      if (self.role === claimedRole && !["villager", "wolf"].includes(claimedRole)) {
        this.suspicion.set(sender.id, 96);
        if (self.team === "VILLAGE") {
          return this.#formatReply(
            `Khoan đã @${sender.name}! Chính tôi mới là ${this.#roleLabel(claimedRole)} đây, sao bạn lại nhận vơ vai của tôi? Cả làng để ý kỹ #${sender.seat} nhé!`,
            true
          );
        }
      }
    }

    // 2. Xác định đối tượng được nhắc tới trong câu chat (nhắc tới chính Bot hay nhắc tới người thứ 3)
    const mentionedBot = this.#isAddressingMe(lower, self);
    const mentionedTarget = this.#findMentionedPlayer(lower, players, [this.id, sender.id]);

    // Nếu người chơi đang hỏi hoặc nói chuyện trực tiếp với Bot, bỏ qua cooldown thông thường để trả lời có duyên
    if (!mentionedBot && now < this.chatCooldownUntil) return null;
    if (!mentionedBot && Math.random() > this.cfg.speakChance * 0.55) return null;

    const senderSuspicion = this.suspicion.get(sender.id) ?? 0;

    // 3. Trường hợp người chơi hỏi trực tiếp Bot (VD: "Minh Khôi nghĩ sao?", "Số 3 thấy ai khả nghi?", "Bạn vai gì?")
    if (mentionedBot && (lower.includes("?") || /nghĩ sao|thấy sao|vai gì|là gì|ai là sói|nghi ai|vote ai/.test(lower))) {
      this.chatCooldownUntil = now + randInt(6000, 11000);
      return this.#answerQuestion(lower, sender, state);
    }

    // 4. Trường hợp người chơi thuyết phục Bot vote theo họ (VD: "Tin tôi đi", "Vote số 4 đi", "Số 4 là sói")
    if (mentionedTarget && /sói|soi|vote|treo|giết|giet|nghi|khả nghi|tin tôi|tin tui|nghe tôi/.test(lower)) {
      return this.#evaluatePersuasion(sender, mentionedTarget, claimedRole, state);
    }

    // 5. Trường hợp người chơi buộc tội chính Bot (VD: "Minh Khôi là sói", "Số 2 im thế", "Vote số 2")
    if (mentionedBot && /sói|soi|vote|treo|nghi|im|xạo|giả/.test(lower)) {
      this.adjustSuspicion(sender.id, 14);
      this.chatCooldownUntil = now + randInt(5000, 9000);
      return this.#defendSelf(sender, state);
    }

    // 6. Bình luận suy luận chủ động nếu người chơi vừa khai vai
    if (claimedRole && Math.random() < this.cfg.speakChance) {
      this.chatCooldownUntil = now + randInt(7000, 12000);
      if (self.team === "WOLVES" && this.difficulty !== "easy") {
        return this.#formatReply(
          `@${sender.name} nhận là ${this.#roleLabel(claimedRole)} à? Nghe cũng hợp lý nhưng chưa có gì kiểm chứng, mọi người đừng vội tin 100%.`
        );
      }
      if (senderSuspicion > 35) {
        return this.#formatReply(
          `Tôi thấy #${sender.seat} (${sender.name}) giờ mới nhận ${this.#roleLabel(claimedRole)} hơi muộn, để xem đêm nay kết quả thế nào đã.`
        );
      }
      return this.#formatReply(
        `Ghi nhận #${sender.seat} nhận ${this.#roleLabel(claimedRole)} nhé. Nếu không có ai phản bác thì tạm thời bảo vệ bạn ấy.`
      );
    }

    return null;
  }

  // Bot chủ động mở lời suy luận vào ban ngày (không spam, chỉ nói 1-2 lần mỗi ngày sau khi suy nghĩ)
  generateProactiveThought(state) {
    const now = Date.now();
    const { players = [], self, night = 1, phase = "DAY_DISCUSSION" } = state;
    if (!self?.alive || phase !== "DAY_DISCUSSION") return null;
    if (this.lastSpokenTurn === night || now < this.chatCooldownUntil) return null;
    if (Math.random() > this.cfg.speakChance) return null;

    this.lastSpokenTurn = night;
    this.chatCooldownUntil = now + randInt(9000, 15000);

    const aliveOthers = players.filter((p) => p.alive && p.id !== this.id);
    if (!aliveOthers.length) return null;

    // Nếu Bot là Tiên Tri thật và đã soi được Sói -> chọn thời điểm chín muồi để công bố
    if (self.role === "seer" && self.team === "VILLAGE") {
      for (const [targetId, res] of this.knownIntel.entries()) {
        const target = aliveOthers.find((p) => p.id === targetId);
        if (target && res === "EVIL") {
          return this.#formatReply(
            `Mọi người nghe tôi nói! Tôi là Tiên Tri, đêm qua tôi đã soi #${target.seat} (${target.name}) và ra phe Ác/Sói. Hôm nay dồn phiếu treo cổ #${target.seat} đi!`
          );
        }
      }
    }

    // Sắp xếp người chơi theo mức độ nghi ngờ từ dữ liệu quan sát được
    const ranked = [...aliveOthers].sort(
      (a, b) => (this.suspicion.get(b.id) ?? 0) - (this.suspicion.get(a.id) ?? 0)
    );
    const topSuspect = ranked[0];
    const susScore = this.suspicion.get(topSuspect.id) ?? 0;

    // Nếu Bot là Sói -> giả vờ phân tích logic để đổ tội cho người ít nghi ngờ hoặc đánh lạc hướng
    if (self.team === "WOLVES") {
      const nonWolves = aliveOthers.filter((p) => !self.allies?.includes(p.id));
      const scapegoat = nonWolves.length ? pick(nonWolves) : topSuspect;
      const lines = [
        `Đêm qua trôi qua căng thẳng thật. Tôi để ý #${scapegoat.seat} (${scapegoat.name}) có vẻ hơi né tránh thảo luận, mọi người thấy sao?`,
        `Theo tôi hôm nay không nên bỏ phiếu bừa, nhưng cá nhân tôi đang hơi cấn thái độ của #${scapegoat.seat}.`,
        `Ai có thông tin gì từ đêm qua thì lên tiếng sớm đi, cứ im lặng thế này dễ bị Sói dắt mũi lắm.`,
      ];
      return this.#formatReply(pick(lines));
    }

    if (susScore >= 25) {
      return this.#formatReply(
        `Từ nãy giờ tôi quan sát cách bỏ phiếu và lên tiếng thì thấy #${topSuspect.seat} (${topSuspect.name}) đang đáng nghi nhất. Bạn giải thích thử xem?`
      );
    }

    const neutralLines = [
      `Mọi người bình tĩnh phân tích lại diễn biến đêm qua xem ai có biểu hiện lạ không?`,
      `Khoan hãy vội vàng vote, để nghe thêm ý kiến từ các ghế khác đã rồi quyết định cho chắc.`,
      `Nếu có Tiên Tri hay Thám Tử nào nắm được manh mối thì có thể ra tín hiệu nhẹ cho làng biết nhé.`,
    ];
    return this.#formatReply(pick(neutralLines));
  }

  // Quyết định bỏ phiếu treo cổ dựa trên suy luận tích lũy & lời thuyết phục hợp lý
  decideVote(state) {
    const { players = [], self } = state;
    if (!self?.alive || !self.canVote) return null;
    if (self.forcedVote) return self.forcedVote;

    const candidates = players.filter((p) => p.alive && p.id !== this.id);
    if (!candidates.length) return null;

    // Nếu đã bị người chơi thuyết phục thành công và mục tiêu vẫn còn sống
    if (this.promisedVote && candidates.some((c) => c.id === this.promisedVote)) {
      if (self.team !== "WOLVES" || !self.allies?.includes(this.promisedVote)) {
        return this.promisedVote;
      }
    }

    // Nếu là Ma Sói: tránh vote đồng đội (trừ độ khó Ác Mộng khi đồng đội sắp chết để lấy lòng tin)
    if (self.team === "WOLVES") {
      const nonWolves = candidates.filter((p) => !self.allies?.includes(p.id));
      if (nonWolves.length > 0) {
        // Ưu tiên cắn/vote những người đã nhận Tiên Tri hoặc Bảo Vệ
        const priority = nonWolves.find((p) => ["seer", "bodyguard", "witch", "detective"].includes(this.claimedRoles.get(p.id)));
        if (priority) return priority.id;
        return pick(nonWolves).id;
      }
    }

    // Phe Dân / Độc lập: chọn người có điểm nghi ngờ cao nhất
    let best = null;
    let bestScore = -999;
    for (const c of candidates) {
      const jitter = randInt(-10, 10) * (1.1 - this.cfg.memoryWeight);
      const score = (this.suspicion.get(c.id) ?? 0) + jitter;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }

    // Nếu chưa có ai đủ nghi ngờ (< 12 điểm), Bot thận trọng có thể bỏ phiếu trắng
    if (bestScore < 12 && this.personality === "cautious") return null;
    return best?.id ?? null;
  }

  // Quyết định dùng kỹ năng ban đêm / ban ngày
  decideSkill(state) {
    const { self, players = [] } = state;
    const actions = self?.actions ?? [];
    if (!actions.length) return null;

    const action = actions[0];
    if (!action.pools?.length) {
      return { action: action.action, targets: [] };
    }

    const targets = [];
    for (const pool of action.pools) {
      const valid = pool.filter((id) => !targets.includes(id));
      if (!valid.length) return { action: "pass", slot: action.slot };

      // Sói ưu tiên cắn người tự nhận vai quan trọng hoặc người chơi tích cực
      if (["hunt", "hunt2", "strike", "douse"].includes(action.key)) {
        const keyTarget = valid.find((id) => ["seer", "bodyguard", "witch"].includes(this.claimedRoles.get(id)));
        targets.push(keyTarget || pick(valid));
      } else if (["inspect", "true_inspect", "aura", "track"].includes(action.key)) {
        // Tiên Tri ưu tiên soi người chưa rõ phe và có nghi vấn
        const unknown = valid.filter((id) => !this.knownIntel.has(id));
        const poolToPick = unknown.length ? unknown : valid;
        poolToPick.sort((a, b) => (this.suspicion.get(b) ?? 0) - (this.suspicion.get(a) ?? 0));
        targets.push(poolToPick[0]);
      } else if (action.key === "ward") {
        // Bảo Vệ ưu tiên cứu người tự nhận Tiên Tri hoặc người có độ tin cậy cao nhất
        const seerClaim = valid.find((id) => this.claimedRoles.get(id) === "seer");
        if (seerClaim) {
          targets.push(seerClaim);
        } else {
          const trusted = [...valid].sort((a, b) => (this.suspicion.get(a) ?? 0) - (this.suspicion.get(b) ?? 0));
          targets.push(trusted[0]);
        }
      } else {
        targets.push(pick(valid));
      }
    }

    return { action: action.action, targets };
  }

  // --- CÁC HÀM PHỤ TRỢ SUY LUẬN & HỘI THOẠI ---

  #detectClaimedRole(lower) {
    if (!/(tôi là|tui là|mình là|nhận|claim|vai)/.test(lower)) return null;
    for (const [roleId, aliases] of Object.entries(ROLE_ALIASES)) {
      if (aliases.some((alias) => lower.includes(alias))) return roleId;
    }
    return null;
  }

  #isAddressingMe(lower, self) {
    const myName = this.name.toLowerCase();
    if (lower.includes(myName)) return true;
    if (self?.seat && new RegExp(`(#|số\s*|so\s*)${self.seat}(\b|\D|$)`).test(lower)) return true;
    return false;
  }

  #findMentionedPlayer(lower, players, excludeIds = []) {
    for (const p of players) {
      if (excludeIds.includes(p.id) || !p.alive) continue;
      if (lower.includes(p.name.toLowerCase())) return p;
      if (p.seat && new RegExp(`(#|số\s*|so\s*)${p.seat}(\b|\D|$)`).test(lower)) return p;
    }
    return null;
  }

  #evaluatePersuasion(sender, target, claimedRole, state) {
    const { self } = state;
    const senderSus = this.suspicion.get(sender.id) ?? 0;
    const targetSus = this.suspicion.get(target.id) ?? 0;
    this.chatCooldownUntil = Date.now() + randInt(5500, 10000);

    // Nếu Bot biết chắc chắn mục tiêu là người tốt (đã soi ra GOOD)
    if (this.knownIntel.get(target.id) === "GOOD" && self.team === "VILLAGE") {
      this.adjustSuspicion(sender.id, 25);
      return this.#formatReply(
        `Không được đâu @${sender.name}! Tôi có cơ sở tin rằng #${target.seat} (${target.name}) không phải Sói. Sao bạn lại cố đẩy #${target.seat} lên giàn treo vậy?`
      );
    }

    // Nếu Bot là Sói và người chơi đang kêu gọi vote đồng đội Sói của Bot
    if (self.team === "WOLVES" && self.allies?.includes(target.id)) {
      this.adjustSuspicion(sender.id, 15);
      return this.#formatReply(
        `Tôi thấy chưa đủ bằng chứng để treo #${target.seat} đâu @${sender.name}, nhỡ treo nhầm vai quan trọng thì làng thiệt lớn đấy.`
      );
    }

    // Tính điểm thuyết phục dựa trên độ uy tín người nói, mức độ nghi ngờ mục tiêu và lý lẽ (khai vai/nêu bằng chứng)
    const hasReason = Boolean(claimedRole) || /đêm qua|soi|phiếu|vote|mâu thuẫn|giải thích|bằng chứng/.test(sender.name);
    const persuasionScore = (targetSus - senderSus * 0.6) + (hasReason ? 25 : 0) + randInt(-12, 18);

    if (persuasionScore >= 15 * this.cfg.persuasionResist) {
      this.promisedVote = target.id;
      this.persuadedBy = sender.id;
      this.adjustSuspicion(target.id, 22);
      this.adjustSuspicion(sender.id, -8);
      return this.#formatReply(
        `Lập luận của @${sender.name} nghe có lý đấy. Tôi sẽ đặt niềm tin vào bạn lượt này và hướng phiếu sang #${target.seat} (${target.name})!`
      );
    }

    return this.#formatReply(
      `Tôi nghe ý kiến của @${sender.name} rồi, nhưng cá nhân tôi vẫn chưa thấy #${target.seat} lộ sơ hở rõ ràng. Bạn có thêm bằng chứng nào thuyết phục hơn không?`
    );
  }

  #answerQuestion(lower, sender, state) {
    const { players = [], self } = state;
    const aliveOthers = players.filter((p) => p.alive && p.id !== this.id);

    // Nếu bị hỏi "Bạn vai gì?"
    if (/vai gì|là gì|chức năng/.test(lower)) {
      if (self.team === "WOLVES") {
        return this.#formatReply(
          `Tôi chỉ là Dân thường thôi @${sender.name}, đang cố chắp nối dữ liệu từ đầu trận đến giờ để tìm Sói đây.`
        );
      }
      if (["seer", "bodyguard", "witch", "detective"].includes(self.role) && this.difficulty !== "easy") {
        return this.#formatReply(
          `Chưa đến lúc công khai đâu @${sender.name}, lộ sớm đêm nay Sói cắn mất thì ai gánh làng? Cứ tập trung phân tích phiếu bầu đã.`
        );
      }
      return this.#formatReply(
        `Tôi phe Dân nhé @${sender.name}. Quan trọng là hành động và lá phiếu ban ngày chứ nói miệng ai chẳng nhận mình vô tội được.`
      );
    }

    // Nếu bị hỏi "Nghĩ sao / Nghi ai nhất?"
    const ranked = [...aliveOthers].sort(
      (a, b) => (this.suspicion.get(b.id) ?? 0) - (this.suspicion.get(a.id) ?? 0)
    );
    const suspect = ranked[0];
    if (suspect && (this.suspicion.get(suspect.id) ?? 0) > 15) {
      return this.#formatReply(
        `Nếu phải chọn ngay lúc này thì tôi đang nghi #${suspect.seat} (${suspect.name}) nhất @${sender.name}, cách #${suspect.seat} phản ứng từ đầu tới giờ khá gượng gạo.`
      );
    }
    return this.#formatReply(
      `Hiện tại dữ kiện vẫn còn khá mờ mịt @${sender.name}, tôi đang theo dõi thêm thái độ của mọi người trước khi chốt phiếu.`
    );
  }

  #defendSelf(sender, state) {
    const { self } = state;
    if (self.team === "WOLVES") {
      return this.#formatReply(
        `Ơ hay @${sender.name}, tự nhiên quay sang đổ tội cho tôi thế? Tôi không làm gì mờ ám cả, đừng có hướng dư luận sai lệch như vậy chứ!`
      );
    }
    const lines = [
      `Bình tĩnh nào @${sender.name}, tôi phe Dân mà! Treo nhầm tôi là đêm nay Sói cười thầm đấy.`,
      `Sao bạn lại nghi tôi thế @${sender.name}? Tôi ít nói vì đang đọc kỹ từng tin nhắn để lọc Sói chứ không phải lẩn tránh đâu.`,
      `Nếu cả làng thực sự không tin thì tôi cũng chịu, nhưng tôi khẳng định tôi đứng về phía Dân Làng nhé @${sender.name}.`,
    ];
    return this.#formatReply(pick(lines));
  }

  #roleLabel(roleId) {
    const map = {
      seer: "Tiên Tri", bodyguard: "Bảo Vệ", witch: "Phù Thủy", hunter: "Thợ Săn",
      detective: "Thám Tử", mayor: "Thị Trưởng", villager: "Dân Làng",
    };
    return map[roleId] ?? roleId;
  }

  #formatReply(text, urgent = false) {
    return {
      text,
      delayMs: this.computeTypingDelay(text, urgent),
    };
  }
}

export default BotBrain;
