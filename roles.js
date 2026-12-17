import { randomInt } from "node:crypto";

export const PHASE = Object.freeze({
  LOBBY_COUNTDOWN: "LOBBY_COUNTDOWN",
  ROLE_REVEAL: "ROLE_REVEAL",
  NIGHT: "NIGHT",
  MORNING_REPORT: "MORNING_REPORT",
  DAY_DISCUSSION: "DAY_DISCUSSION",
  DAY_VOTING: "DAY_VOTING",
  LAST_WORDS: "LAST_WORDS",
  EXECUTION: "EXECUTION",
  ENDED: "ENDED",
});

export const STEP = Object.freeze({ PLAN: "PLAN", POTIONS: "POTIONS" });
export const TEAM = Object.freeze({
  VILLAGE: "VILLAGE",
  WOLVES: "WOLVES",
  NEUTRAL: "NEUTRAL",
  VAMPIRES: "VAMPIRES",
});

const F = PHASE;
const V = TEAM.VILLAGE;
const W = TEAM.WOLVES;
const I = TEAM.NEUTRAL;
const A = TEAM.VAMPIRES;
const PLAN = STEP.PLAN;
const POTIONS = STEP.POTIONS;
const DAY = "DAY";
const AIM = "AIM";

const card = (team, name, sound, description, skills = [], wolf = false) =>
  Object.freeze({ team, name, sound, description, skills: Object.freeze(skills), wolf });

export const ROLES = Object.freeze({
  villager: card(V, "Dân Làng", "village_bell", "Điều tra bằng thảo luận và lá phiếu."),
  seer: card(V, "Tiên Tri", "crystal_chime", "Soi một người để nhận kết quả Thiện hoặc Ác.", ["inspect"]),
  apprentice: card(V, "Tiên Tri Tập Sự", "crystal_chime", "Kế thừa phép soi khi một Tiên Tri thật tử nạn.", ["inspect"]),
  aura: card(V, "Thầy Bói Hào Quang", "crystal_chime", "Biết mục tiêu có vai trò đặc biệt hay không.", ["aura"]),
  detective: card(V, "Thám Tử", "casebook", "Đối chiếu hai người xem có cùng phe không.", ["compare"]),
  guard: card(V, "Bảo Vệ", "holy_shield", "Che chở một người; không lặp mục tiêu hai đêm liền.", ["ward"]),
  hunter: card(V, "Thợ Săn", "musket", "Khi chết, lập tức hạ một người theo mục tiêu ưu tiên."),
  witch: card(V, "Phù Thủy", "bubbling_potion", "Một bình cứu cú cắn thường và một bình độc.", ["poison", "save"]),
  mayor: card(V, "Thị Trưởng", "gavel", "Công khai vai để lá phiếu có trọng số hai.", ["reveal"]),
  elder: card(V, "Già Làng", "old_oak", "Chịu được một cú cắn thường; bị treo khiến Dân mất kỹ năng đêm sau."),
  cupid: card(V, "Thần Tình Yêu", "heart_strings", "Đêm đầu ghép hai người; họ chia sẻ số phận.", ["bond"]),
  watcher: card(V, "Kẻ Gác Đêm", "soft_steps", "Biết ai đã tới nhà của mục tiêu.", ["watch"]),
  priest: card(V, "Mục Sư", "holy_choir", "Phán một người ban ngày; nếu không phải Sói thật, chính mình tử nạn.", ["holy"]),
  medium: card(V, "Đồng Bóng", "ghost_echo", "Giao tiếp với Ma ban đêm và hồi sinh một người một lần.", ["revive"]),
  judge: card(V, "Kẻ Phán Xét", "gavel", "Một lần tạo hai phiên bỏ phiếu trong cùng ngày.", ["double_trial"]),
  smith: card(V, "Thợ Rèn", "silver_anvil", "Một lần ngăn bầy Sói đi săn vào đêm kế tiếp.", ["silver"]),
  peace_flute: card(V, "Người Thổi Sáo Hòa Bình", "bamboo_flute", "Một lần hủy phiên treo cổ trong ngày.", ["cancel_trial"]),
  sleepwalker: card(V, "Kẻ Mộng Du", "soft_steps", "Cảm nhận ai ở hai ghế cạnh mình đã hành động đêm.", []),
  knight: card(V, "Hiệp Sĩ", "steel_shield", "Nếu chết do Sói cắn, hạ một Sói thật khi trời sáng."),
  jailer: card(V, "Quản Ngục", "prison_slam", "Chọn tù nhân ban ngày; ban đêm có kênh riêng và một lần phán quyết.", ["jail", "jail_exec"]),
  scapegoat: card(V, "Kẻ Thế Thân", "broken_bell", "Đăng ký chịu án thay cho người được làng chọn.", ["substitute"]),
  spirit: card(V, "Nhà Tâm Linh", "crystal_chime", "Nhận nhóm tên có ít nhất một người không thuộc phe Dân."),
  drunk: card(V, "Kẻ Say Rượu", "crystal_chime", "Tin mình là Tiên Tri, nhưng kết quả soi luôn đảo ngược.", ["inspect"]),
  exorcist: card(V, "Thợ Săn Ma Cà Rồng (Trừ Tà)", "holy_choir", "Khóa kỹ năng chủ động đêm của một mục tiêu không thuộc phe Dân.", ["cleanse"]),
  messenger: card(V, "Người Đưa Tin", "sealed_scroll", "Có thể chỉ định người nhận riêng cho di thư."),
  tracker: card(V, "Hoa Tiêu", "casebook", "Theo dõi một người để biết họ đã ghé nhà ai.", ["track"]),

  wolf: card(W, "Ma Sói Thường", "wolf_howl", "Bỏ phiếu chọn nạn nhân cùng bầy Sói.", [], true),
  alpha: card(W, "Sói Đầu Đàn", "alpha_shift", "Một lần thay cú cắn đầu của bầy bằng cải phe.", ["convert_pack"], true),
  wolf_seer: card(W, "Sói Tiên Tri", "dark_chime", "Soi chính xác vai trò thật của một người.", ["true_inspect"], true),
  wolf_mage: card(W, "Sói Pháp Sư", "dark_hex", "Yểm bùa để kết quả của Tiên Tri hiện Ác.", ["hex"], true),
  wolf_shadow: card(W, "Sói Bóng Tối", "shadow_whoosh", "Một lần giấu danh tính người bỏ phiếu trong ngày.", ["hide_votes"], true),
  wolf_rage: card(W, "Sói Điên Cuồng", "claw_slash", "Một lần khiến cú cắn của bầy xuyên bảo vệ.", ["rage_pack"], true),
  wolf_mimic: card(W, "Sói Giả Dạng", "mirror_break", "Dùng vai của nạn nhân bầy cắn chết để qua mắt Tiên Tri.", [], true),
  wolf_young: card(W, "Sói Trẻ", "young_howl", "Khi chết, cho bầy thêm một mục tiêu vào đêm sau.", [], true),
  wolf_nightmare: card(W, "Sói Ác Mộng", "shadow_whoosh", "Khóa kỹ năng chủ động của mục tiêu vào đêm sau.", ["nightmare"], true),
  wolf_silence: card(W, "Sói Câm Lặng", "shadow_whoosh", "Khóa chat và mic của mục tiêu suốt ngày hôm sau.", ["silence"], true),
  wolf_puppet: card(W, "Sói Thao Túng", "shadow_whoosh", "Một lần đổi đích lá phiếu của một người.", ["force_vote"], true),
  wolf_hidden: card(W, "Sói Ẩn Mình", "hidden_whisper", "Hiện là phe Dân trước Tiên Tri và Thám Tử.", [], true),
  sorcerer: card(W, "Kẻ Phản Bội", "dark_chime", "Tìm Tiên Tri hoặc Sói thật; không tham gia cắn.", ["find_seer"]),
  minion: card(W, "Kẻ Gây Rối", "crooked_bell", "Biết các Sói thật nhưng không được chúng nhận diện mặc định."),

  jester: card(I, "Kẻ Chán Đời", "jester_laugh", "Thắng một mình nếu được làng chọn và thực sự bị treo."),
  headhunter: card(I, "Thợ Săn Tiền Thưởng", "bounty_stamp", "Thắng khi mục tiêu bí mật được làng chọn và thực sự bị treo."),
  serial: card(I, "Sát Nhân Hàng Loạt", "blade_sharpen", "Hạ một người mỗi đêm; miễn nhiễm cú cắn thường.", ["strike"]),
  arsonist: card(I, "Kẻ Phóng Hỏa", "fire_blast", "Đánh dấu nhà và kích hoạt đồng loạt vào một đêm khác.", ["douse", "ignite"]),
  vampire: card(I, "Ma Cà Rồng", "vampire_chime", "Cải phe người bị cắn; tự tử nạn nếu cắn trúng Sói thật.", ["embrace"]),
  doppel: card(I, "Kẻ Đánh Cắp Danh Tính", "mirror_break", "Chọn người đêm đầu; nhận vai của họ khi họ chết.", ["imprint"]),
  necromancer: card(I, "Chúa Tể Xác Sống", "ghost_echo", "Mượn một kỹ năng chủ động của xác một lần."),
  bomber: card(I, "Kẻ Đặt Bom", "spectral_explosion", "Đặt dấu nổ sau hai đêm lên một ghế và hai ghế kề.", ["plant"]),
  cannibal: card(I, "Kẻ Ăn Thịt Người", "blade_sharpen", "Nhận thêm một mạng nếu mục tiêu chọn tử nạn đêm đó.", ["feed"]),
  fallen_angel: card(I, "Thiên Thần Sa Ngã", "holy_shield", "Một đêm có khiên; đồng thắng nếu sống tới cuối.", ["immortal"]),
});

const rule = (at, sound, once = false, slot = "role") => ({ at, sound, once, slot });
export const SKILLS = Object.freeze(Object.fromEntries(Object.entries({
  hunt: rule(PLAN, "claw_slash", false, "hunt"),
  hunt2: rule(PLAN, "claw_slash", false, "hunt2"),
  aim: rule(AIM, "steel_shield"),
  inspect: rule(PLAN, "crystal_chime"),
  aura: rule(PLAN, "crystal_chime"),
  compare: rule(PLAN, "casebook"),
  ward: rule(PLAN, "holy_shield"),
  poison: rule(PLAN, "poison_shatter", true),
  save: rule(POTIONS, "bubbling_potion", true, "potion"),
  reveal: rule(DAY, "gavel", true),
  bond: rule(PLAN, "heart_strings", true),
  watch: rule(PLAN, "soft_steps"),
  holy: rule(DAY, "holy_choir", true),
  revive: rule(PLAN, "ghost_echo", true),
  double_trial: rule(DAY, "gavel", true),
  silver: rule(DAY, "silver_anvil", true),
  cancel_trial: rule(DAY, "bamboo_flute", true),
  jail: rule(DAY, "prison_slam"),
  jail_exec: rule(PLAN, "prison_slam", true),
  substitute: rule(DAY, "broken_bell"),
  cleanse: rule(PLAN, "holy_choir"),
  track: rule(PLAN, "casebook"),
  convert_pack: rule(PLAN, "alpha_shift", true),
  true_inspect: rule(PLAN, "dark_chime"),
  hex: rule(PLAN, "dark_hex"),
  hide_votes: rule(DAY, "shadow_whoosh", true),
  rage_pack: rule(PLAN, "claw_slash", true),
  nightmare: rule(PLAN, "shadow_whoosh"),
  silence: rule(PLAN, "shadow_whoosh"),
  force_vote: rule(DAY, "shadow_whoosh", true),
  find_seer: rule(PLAN, "dark_chime"),
  strike: rule(PLAN, "blade_sharpen"),
  douse: rule(PLAN, "ember_mark"),
  ignite: rule(PLAN, "fire_blast"),
  embrace: rule(PLAN, "vampire_chime"),
  imprint: rule(PLAN, "mirror_break", true),
  plant: rule(PLAN, "spectral_explosion"),
  feed: rule(PLAN, "blade_sharpen"),
  immortal: rule(PLAN, "holy_shield", true),
}).map(([key, value]) => [key, Object.freeze(value)])));

const READS = new Set(["inspect", "aura", "compare", "watch", "track", "true_inspect", "find_seer"]);
const DAY_IN_VOTING = new Set(["reveal", "substitute", "force_vote", "cancel_trial"]);
const LONE_THREATS = new Set(["serial", "arsonist", "necromancer", "bomber", "cannibal"]);
const PHYSICAL_BITE = new Set(["hunt", "hunt2", "convert_pack", "rage_pack"]);
const HIT_ORDER = Object.freeze({
  JAIL_VERDICT: 0, WOLF_BITE: 1, POISON: 2, LONE_STRIKE: 3,
  FIRE: 4, SPECTRAL_BOMB: 5, VAMPIRE_REBOUND: 6,
});

const wolfBody = (p) => Boolean(p && ROLES[p.role].wolf);
const shownRole = (p) => p.role === "drunk" ? "seer" : p.role;
const invalid = (code) => { throw new Error(code); };
const keyOf = (id, slot) => `${id}:${slot}`;

function newKit(role) {
  return {
    used: new Set(), aim: null, guard: null, mayor: false, substituteDay: 0,
    wolfArmor: role === "elder" ? 1 : 0, extraLives: 0, mask: null,
    oil: new Set(), imprint: null, bounty: null,
  };
}

function newBatch() {
  return { deaths: [], cursor: 0, knights: [] };
}

export class Match {
  constructor({ players, deck, rng = randomInt, shuffle = true, uniqueSpecials = false, maxNights = 40 } = {}) {
    if (!Array.isArray(players) || players.length < 5 || players.length > 30) invalid("PLAYER_COUNT");
    if (!Array.isArray(deck) || deck.length !== players.length ||
        deck.some((id) => typeof id !== "string" || !Object.hasOwn(ROLES, id))) invalid("INVALID_DECK");
    if (typeof rng !== "function" || !Number.isInteger(maxNights) || maxNights < 2 || maxNights > 100) {
      invalid("INVALID_RULES");
    }
    const repeatable = new Set(["villager", "wolf"]);
    const specials = deck.filter((id) => !repeatable.has(id));
    if (uniqueSpecials && new Set(specials).size !== specials.length) invalid("DUPLICATE_SPECIAL_ROLE");

    this.rng = rng;
    this.uniqueSpecials = Boolean(uniqueSpecials);
    this.maxNights = maxNights;
    const assigned = shuffle ? this.shuffled(deck) : [...deck];
    const ids = new Set();
    this.players = players.map((input, i) => {
      const id = input?.id;
      const name = typeof input?.name === "string" ? input.name.normalize("NFC").trim() : "";
      if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,48}$/.test(id) || ids.has(id)) invalid("INVALID_PLAYER_ID");
      if (!name || name.length > 32 || /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(name)) {
        invalid("INVALID_PLAYER_NAME");
      }
      ids.add(id);
      return {
        id, name, seat: i + 1, bot: input.bot === true, alive: true,
        role: assigned[i], kit: newKit(assigned[i]), partner: null, loveTeam: null,
        skipNight: 0, mutedDay: 0, will: null,
      };
    });
    this.byId = new Map(this.players.map((p) => [p.id, p]));
    this.phase = F.LOBBY_COUNTDOWN;
    this.phaseId = 1;
    this.step = null;
    this.night = 0;
    this.log = [];
    this.pending = new Map();
    this.jails = new Map();
    this.bombs = [];
    this.ctx = null;
    this.day = null;
    this.seerLost = false;
    this.silverNight = 0;
    this.extraHuntNight = 0;
    this.villageOffNight = 0;
    this.result = null;
    for (const p of this.players) this.assignBounty(p);
  }

  pick(list) {
    if (!list.length) return null;
    const index = this.rng(list.length);
    if (!Number.isInteger(index) || index < 0 || index >= list.length) invalid("INVALID_RNG");
    return list[index];
  }

  shuffled(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.rng(i + 1);
      if (!Number.isInteger(j) || j < 0 || j > i) invalid("INVALID_RNG");
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  living() {
    return this.players.filter((p) => p.alive);
  }

  side(p) {
    if (p.loveTeam) return p.loveTeam;
    if (p.role === "vampire") return A;
    const team = ROLES[p.role].team;
    return team === I ? `SOLO:${p.id}` : team;
  }

  neighbors(p) {
    const n = this.players.length;
    return [this.players[(p.seat + n - 2) % n], this.players[p.seat % n]];
  }

  assignBounty(p) {
    if (p.role === "headhunter") {
      p.kit.bounty = this.pick(this.living().filter((q) => q.id !== p.id))?.id ?? null;
    }
  }

  updateBond(p) {
    const q = this.byId.get(p.partner);
    if (!q || p.loveTeam) return;
    if (this.side(p) !== this.side(q)) {
      p.loveTeam = q.loveTeam = `LOVERS:${Math.min(p.seat, q.seat)}:${Math.max(p.seat, q.seat)}`;
      this.event("LOVERS_FACTION", { ids: [p.id, q.id] }, [p.id, q.id]);
    }
  }

  changeRole(p, role) {
    p.role = role;
    p.kit = newKit(role);
    this.assignBounty(p);
    this.updateBond(p);
    this.event("ROLE_CHANGED", { role: shownRole(p) }, [p.id]);
  }

  event(type, data = {}, to = null) {
    this.log.push({ type, data, to, night: this.night, phase: this.phase });
  }

  enter(phase, step = null) {
    this.phase = phase;
    this.step = step;
    this.phaseId++;
    this.pending.clear();
  }

  startNight() {
    const scheduled = this.day?.jails ?? new Map();
    this.night++;
    this.jails.clear();
    const claimed = new Set();
    for (const warden of this.players) {
      const inmate = this.byId.get(scheduled.get(warden.id));
      if (!warden.alive || !inmate?.alive || claimed.has(inmate.id)) continue;
      this.jails.set(warden.id, inmate.id);
      claimed.add(inmate.id);
      this.event("JAIL_OPENED", { wardenId: warden.id, inmateId: inmate.id }, [warden.id, inmate.id]);
    }
    this.day = {
      round: 1, rounds: 1, shadow: false, cancelled: false, nominee: null,
      votes: new Map(), forced: new Map(), early: new Set(), jails: new Map(),
    };
    this.ctx = null;
    this.enter(F.NIGHT, PLAN);
  }

  isJailed(id) {
    return Array.from(this.jails.values()).includes(id);
  }

  villageOff(p) {
    return this.villageOffNight === this.night && this.side(p) === V;
  }

  nightOff(p) {
    return this.isJailed(p.id) || p.skipNight === this.night || this.villageOff(p) ||
      Boolean(this.ctx?.blocked.has(p.id));
  }

  canHunt(p) {
    return wolfBody(p) && this.silverNight !== this.night;
  }

  muted(p) {
    return this.night > 0 && p.mutedDay === this.night &&
      [F.MORNING_REPORT, F.DAY_DISCUSSION, F.DAY_VOTING, F.LAST_WORDS, F.EXECUTION].includes(this.phase);
  }

  active(id, phaseId) {
    if (phaseId !== this.phaseId) invalid("STALE_PHASE");
    const p = this.byId.get(id);
    if (!p?.alive) invalid("NOT_ALIVE");
    if (this.phase === F.ENDED || this.phase === F.LOBBY_COUNTDOWN) invalid("ACTION_NOT_ALLOWED");
    return p;
  }

  poolsFor(p, key, corpse = null) {
    const alive = this.living();
    const others = alive.filter((q) => q.id !== p.id).map((q) => q.id);
    const all = alive.map((q) => q.id);
    switch (key) {
      case "hunt":
      case "hunt2":
        return corpse ? [others] : [alive.filter((q) => !wolfBody(q)).map((q) => q.id)];
      case "convert_pack":
      case "rage_pack":
        return corpse ? [others] : [];
      case "compare":
      case "force_vote":
        return [others, key === "compare" ? others : all];
      case "bond":
        return this.night === 1 ? [all, all] : null;
      case "imprint":
        return this.night === 1 ? [others] : null;
      case "ward":
        return [all.filter((id) => p.kit.guard?.night !== this.night - 1 || p.kit.guard.id !== id)];
      case "revive":
        return [this.players.filter((q) => !q.alive).map((q) => q.id)];
      case "save":
        return [[...new Set(this.ctx.hits.filter((hit) => hit.cause === "WOLF_BITE" && !hit.pierce)
          .map((hit) => hit.id).filter((id) => !this.isJailed(id)))]];
      case "jail_exec": {
        const id = this.jails.get(p.id);
        return id ? [[id]] : null;
      }
      case "double_trial":
        return !this.day.cancelled && this.day.rounds === 1 ? [] : null;
      case "hide_votes":
        return !this.day.cancelled && !this.day.shadow ? [] : null;
      case "cancel_trial":
        return this.day.round === 1 && !this.day.cancelled ? [] : null;
      case "substitute":
        return !p.kit.used.has("substitute") && p.kit.substituteDay !== this.night ? [] : null;
      case "silver":
        return this.silverNight !== this.night + 1 ? [] : null;
      case "reveal":
        return p.kit.mayor ? null : [];
      case "immortal":
        return [];
      case "ignite":
        return [...(corpse ?? p).kit.oil].some((id) => this.byId.get(id)?.alive) ? [] : null;
      case "douse":
        return [others.filter((id) => !p.kit.oil.has(id))];
      case "plant":
        return [others.filter((id) => !this.bombs.some((b) => b.owner === p.id && b.id === id))];
      case "embrace":
        return [others.filter((id) => p.role !== "vampire" || this.byId.get(id).role !== "vampire")];
      default:
        return [others];
    }
  }

  actionsFor(p) {
    if (!p?.alive || this.phase === F.LOBBY_COUNTDOWN || this.phase === F.ENDED) return [];
    const out = [];
    const period = this.phase === F.NIGHT ? this.step :
      [F.DAY_DISCUSSION, F.DAY_VOTING].includes(this.phase) ? DAY : null;

    const add = (key, corpse = null) => {
      const spec = SKILLS[key];
      if (key !== "aim" && spec.at !== period) return;
      if (period === DAY && this.phase === F.DAY_VOTING && !DAY_IN_VOTING.has(key)) return;
      if (!corpse && spec.once && p.kit.used.has(key)) return;
      if (key === "inspect" && (corpse ?? p).role === "apprentice" && !this.seerLost) return;
      if (corpse && PHYSICAL_BITE.has(key) && this.silverNight === this.night) return;
      const pools = this.poolsFor(p, key, corpse);
      if (!pools || pools.some((pool) => !pool.length)) return;
      if (pools.length === 2 && !pools[0].some((x) => pools[1].some((y) => x !== y))) return;
      out.push({
        action: corpse ? `echo/${corpse.id}/${key}` : key, key,
        echoFrom: corpse?.id ?? null, at: spec.at,
        slot: corpse ? (period === POTIONS ? "potion" : "role") : spec.slot,
        once: Boolean(corpse) || spec.once,
        sound: spec.sound, pools,
      });
    };

    if ((p.role === "hunter" || p.role === "knight") && this.phase !== F.EXECUTION &&
        !(this.phase === F.NIGHT && this.villageOff(p))) add("aim");
    if (!period || (this.phase === F.NIGHT && this.nightOff(p))) return out;
    for (const key of ROLES[p.role].skills) {
      if (PHYSICAL_BITE.has(key) && !this.canHunt(p)) continue;
      add(key);
    }
    if (period === PLAN && this.canHunt(p)) {
      add("hunt");
      if (this.extraHuntNight === this.night) add("hunt2");
    }
    if (p.role === "necromancer" && !p.kit.used.has("echo")) {
      for (const corpse of this.players.filter((q) => !q.alive)) {
        for (const key of ROLES[corpse.role].skills) {
          if (key !== "douse") add(key, corpse);
        }
        if (wolfBody(corpse)) add("hunt", corpse);
      }
    }
    return out;
  }

  submit(id, { phaseId, action, targets = [], slot } = {}) {
    const p = this.active(id, phaseId);
    if (!Array.isArray(targets) || targets.length > 2 ||
        targets.some((t) => typeof t !== "string") || new Set(targets).size !== targets.length) {
      invalid("INVALID_TARGETS");
    }
    const options = this.actionsFor(p);
    if (action === "pass") {
      if (this.phase !== F.NIGHT || targets.length ||
          !options.some((opt) => opt.at === this.step && opt.slot === slot)) invalid("CANNOT_PASS_SLOT");
      this.pending.set(keyOf(id, slot), { actorId: id, key: null, action, slot, targets: [] });
      return;
    }
    const opt = options.find((item) => item.action === action);
    if (!opt || targets.length !== opt.pools.length ||
        targets.some((t, i) => !opt.pools[i].includes(t))) invalid("ACTION_NOT_ALLOWED");
    const row = { ...opt, actorId: id, targets: [...targets] };
    if (opt.at === AIM) p.kit.aim = targets[0];
    else if (opt.at === DAY) this.dayAction(p, row);
    else this.pending.set(keyOf(id, opt.slot), row);
  }

  nightReady() {
    if (this.phase !== F.NIGHT) return false;
    return this.living().every((p) => this.actionsFor(p)
      .filter((opt) => opt.at === this.step)
      .every((opt) => this.pending.has(keyOf(p.id, opt.slot))));
  }

  rows() {
    return [...this.pending.values()].filter((row) => row.key)
      .sort((a, b) => this.byId.get(a.actorId).seat - this.byId.get(b.actorId).seat ||
        a.slot.localeCompare(b.slot, "en"));
  }

  use(row) {
    const p = this.byId.get(row.actorId);
    if (row.echoFrom) p.kit.used.add("echo");
    else if (row.once) p.kit.used.add(row.key);
    this.event("SKILL_USED", { action: row.key, sound: row.sound, targets: row.targets }, [p.id]);
  }

  visit(p, ids, pierceJail = false) {
    if (this.ctx.blocked.has(p.id) || (!pierceJail && ids.some((id) => this.isJailed(id)))) return false;
    this.ctx.awake.add(p.id);
    if (!this.ctx.visits.has(p.id)) this.ctx.visits.set(p.id, new Set());
    for (const id of ids) this.ctx.visits.get(p.id).add(id);
    return true;
  }

  lockPlan() {
    this.ctx = {
      blocked: new Set(this.living().filter((p) => this.nightOff(p)).map((p) => p.id)),
      awake: new Set(), visits: new Map(), wards: new Set(), saved: new Set(), hex: new Set(),
      reads: [], hits: [], conversions: [], feeds: [], revives: [],
    };
    const rows = this.rows();
    const cleansed = new Set();
    for (const row of rows.filter((item) => item.key === "cleanse")) {
      const p = this.byId.get(row.actorId);
      const target = this.byId.get(row.targets[0]);
      if (!this.visit(p, row.targets)) continue;
      this.use(row);
      if (this.side(target) !== V) cleansed.add(target.id);
    }
    for (const id of cleansed) this.ctx.blocked.add(id);
    for (const row of rows) {
      if (row.key === "cleanse" || (!row.echoFrom && PHYSICAL_BITE.has(row.key))) continue;
      this.nightAction(row);
    }
    this.lockPack(rows);
    this.enter(F.NIGHT, POTIONS);
  }

  lockPack(rows) {
    const q = this.ctx;
    const hunters = this.living().filter((p) => this.canHunt(p) && !q.blocked.has(p.id));
    if (!hunters.length) return;
    const ids = new Set(hunters.map((p) => p.id));
    const orders = rows.filter((row) => ids.has(row.actorId) && !row.echoFrom);
    const targetFor = (key, except = null) => {
      const counts = new Map();
      for (const row of orders.filter((r) => r.key === key && r.targets[0] !== except)) {
        const id = row.targets[0];
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      return [...counts].sort((a, b) => b[1] - a[1] ||
        this.byId.get(a[0]).seat - this.byId.get(b[0]).seat)[0]?.[0] ?? null;
    };
    const first = targetFor("hunt");
    const targets = [first, targetFor("hunt2", first)].filter(Boolean);
    if (!targets.length) return;
    const mode = orders.find((row) => row.key === "rage_pack") ??
      orders.find((row) => row.key === "convert_pack");
    const rage = mode?.key === "rage_pack";
    if (mode) this.use(mode);
    targets.forEach((id, index) => {
      for (const p of hunters) this.visit(p, [id], rage);
      if (mode?.key === "convert_pack" && index === 0) {
        q.conversions.push({ id, actorId: mode.actorId, role: "wolf" });
      } else {
        q.hits.push({ id, cause: "WOLF_BITE", pierce: rage, pack: true });
      }
    });
  }

  nightAction(row) {
    const p = this.byId.get(row.actorId);
    const corpse = this.byId.get(row.echoFrom);
    const [id, second] = row.targets;
    const target = this.byId.get(id);
    const q = this.ctx;
    const pierce = row.key === "jail_exec" || row.key === "rage_pack";
    if (!this.visit(p, row.targets, pierce)) return;
    if (row.key === "bond" && (target.partner || this.byId.get(second).partner)) return;
    this.use(row);
    if (READS.has(row.key)) {
      q.reads.push(row);
      return;
    }
    switch (row.key) {
      case "hunt":
      case "hunt2":
      case "rage_pack":
        if (!wolfBody(target)) q.hits.push({ id, cause: "WOLF_BITE", pierce });
        break;
      case "convert_pack":
        if (!wolfBody(target)) q.conversions.push({ id, actorId: p.id, role: "wolf" });
        break;
      case "ward":
        q.wards.add(id);
        p.kit.guard = { id, night: this.night };
        break;
      case "immortal":
        q.wards.add(p.id);
        break;
      case "poison":
        q.hits.push({ id, cause: "POISON" });
        break;
      case "save":
        q.saved.add(id);
        break;
      case "revive":
        q.revives.push(id);
        break;
      case "bond": {
        const other = this.byId.get(second);
        target.partner = other.id;
        other.partner = target.id;
        this.updateBond(target);
        this.event("BONDED", { ids: [id, second] }, [id, second, p.id]);
        break;
      }
      case "jail_exec":
        q.hits.push({ id, cause: "JAIL_VERDICT", pierce: true });
        break;
      case "hex":
        q.hex.add(id);
        break;
      case "nightmare":
        target.skipNight = this.night + 1;
        break;
      case "silence":
        target.mutedDay = this.night;
        break;
      case "strike":
        q.hits.push({ id, cause: "LONE_STRIKE" });
        break;
      case "douse":
        p.kit.oil.add(id);
        break;
      case "ignite": {
        const oil = (corpse ?? p).kit.oil;
        for (const marked of oil) q.hits.push({ id: marked, cause: "FIRE" });
        oil.clear();
        break;
      }
      case "embrace":
        q.conversions.push({ id, actorId: p.id, role: "vampire" });
        break;
      case "imprint":
        p.kit.imprint = id;
        break;
      case "plant":
        this.bombs.push({ owner: p.id, id, due: this.night + 2 });
        break;
      case "feed":
        q.feeds.push({ actorId: p.id, id, kit: p.kit });
        break;
      default:
        invalid("UNHANDLED_NIGHT_SKILL");
    }
  }

  seenSide(p, forSeer) {
    if (p.role === "wolf_hidden") return V;
    if (forSeer && this.ctx.hex.has(p.id)) return W;
    if (forSeer && p.kit.mask) return ROLES[p.kit.mask].team;
    return this.side(p);
  }

  reportIntel() {
    const q = this.ctx;
    const autos = this.living().filter((p) => !q.blocked.has(p.id) &&
      (p.role === "spirit" || p.role === "sleepwalker"));
    for (const p of autos) q.awake.add(p.id);
    for (const p of autos) {
      const others = this.living().filter((other) => other.id !== p.id);
      if (p.role === "spirit") {
        const evil = this.pick(others.filter((other) => this.side(other) !== V));
        const names = evil ? this.shuffled([evil, ...this.shuffled(others
          .filter((other) => other.id !== evil.id)).slice(0, 2)]).map((other) => other.id) : [];
        this.event("INTEL", { kind: "spirit", ids: names }, [p.id]);
      } else {
        this.event("INTEL", { kind: "sleepwalker", neighbors: this.neighbors(p)
          .map((other) => ({ id: other.id, acted: q.awake.has(other.id) })) }, [p.id]);
      }
    }
    for (const row of q.reads) {
      const [id, second] = row.targets;
      const p = this.byId.get(row.actorId);
      const t = this.byId.get(id);
      let value;
      switch (row.key) {
        case "inspect": {
          const reversed = (this.byId.get(row.echoFrom) ?? p).role === "drunk";
          value = (this.seenSide(t, true) === V) !== reversed ? "GOOD" : "EVIL";
          break;
        }
        case "aura":
          value = t.role !== "villager";
          break;
        case "compare":
          value = this.seenSide(t, false) === this.seenSide(this.byId.get(second), false);
          break;
        case "watch":
          value = this.players.filter((other) => other.id !== p.id && q.visits.get(other.id)?.has(id))
            .map((other) => other.id);
          break;
        case "track":
          value = Array.from(q.visits.get(id) ?? []);
          break;
        case "true_inspect":
          value = t.role;
          break;
        case "find_seer":
          value = wolfBody(t) ? "WOLF" :
            (t.role === "seer" || (t.role === "apprentice" && this.seerLost)) ? "SEER" : "OTHER";
          break;
        default:
          invalid("UNHANDLED_INTEL");
      }
      this.event("INTEL", { kind: row.key, ids: row.targets, value }, [p.id]);
    }
  }

  warded(id) {
    return this.isJailed(id) || this.ctx.wards.has(id);
  }

  hurt(batch, hit) {
    const p = this.byId.get(hit.id);
    if (!p?.alive) return;
    if (!hit.pierce) {
      if (this.warded(p.id)) return;
      if (hit.cause === "WOLF_BITE") {
        if (this.ctx.saved.has(p.id) || p.role === "serial") return;
        if (p.kit.wolfArmor && !this.villageOff(p)) {
          p.kit.wolfArmor--;
          this.event("ARMOR_HELD", { cause: hit.cause }, [p.id]);
          return;
        }
      }
      if (p.kit.extraLives > 0) {
        p.kit.extraLives--;
        this.event("ARMOR_HELD", { cause: hit.cause }, [p.id]);
        return;
      }
    }
    this.kill(batch, p, hit.cause, hit.pack === true);
  }

  kill(batch, p, cause, pack = false) {
    if (!p?.alive) return;
    p.alive = false;
    batch.deaths.push({
      id: p.id, role: p.role, cause, pack, aim: p.kit.aim, will: p.will,
      nightPassiveOff: this.phase === F.NIGHT && this.villageOff(p),
    });
  }

  resolveDeaths(batch) {
    while (batch.cursor < batch.deaths.length) {
      const death = batch.deaths[batch.cursor++];
      const p = this.byId.get(death.id);
      if (death.role === "seer" && !this.seerLost) {
        this.seerLost = true;
        for (const other of this.living().filter((q) => q.role === "apprentice")) {
          this.event("APPRENTICE_AWAKENED", {}, [other.id]);
        }
      }
      if (death.role === "wolf_young") this.extraHuntNight = this.night + 1;
      if (death.role === "elder" && death.cause === "LYNCH") this.villageOffNight = this.night + 1;
      if (p.partner) this.kill(batch, this.byId.get(p.partner), "LOVER_LINK");
      for (const other of this.living().filter((q) => q.kit.imprint === p.id)) {
        this.changeRole(other, death.role);
      }
      if (death.role === "hunter" && !death.nightPassiveOff) {
        const candidates = this.living();
        const target = candidates.find((q) => q.id === death.aim) ?? this.pick(candidates);
        this.kill(batch, target, "HUNTER_SHOT");
      }
      if (death.role === "knight" && death.cause === "WOLF_BITE" && !death.nightPassiveOff) {
        batch.knights.push(death.aim);
      }
    }
  }

  publishDeaths(batch) {
    for (const d of batch.deaths) {
      this.event("DEATH", {
        id: d.id, role: d.role, cause: d.cause, will: d.will?.recipient ? null : d.will?.text ?? null,
      });
      if (d.will?.recipient) {
        this.event("PRIVATE_WILL", { from: d.id, text: d.will.text }, [d.will.recipient]);
      }
    }
  }

  finishNight() {
    const q = this.ctx;
    for (const row of this.rows()) this.nightAction(row);
    this.reportIntel();
    for (const bomb of this.bombs.filter((b) => b.due === this.night)) {
      const center = this.byId.get(bomb.id);
      for (const target of [center, ...this.neighbors(center)]) {
        q.hits.push({ id: target.id, cause: "SPECTRAL_BOMB" });
      }
    }
    this.bombs = this.bombs.filter((b) => b.due > this.night);
    for (const bite of q.conversions) {
      if (bite.role === "vampire" && wolfBody(this.byId.get(bite.id)) && !this.warded(bite.id)) {
        q.hits.push({ id: bite.actorId, cause: "VAMPIRE_REBOUND", pierce: true });
      }
    }

    const batch = newBatch();
    for (const hit of q.hits.sort((a, b) => HIT_ORDER[a.cause] - HIT_ORDER[b.cause])) this.hurt(batch, hit);
    this.resolveDeaths(batch);

    const conversions = [...q.conversions].sort((a, b) =>
      Number(a.role !== "wolf") - Number(b.role !== "wolf") ||
      this.byId.get(a.actorId).seat - this.byId.get(b.actorId).seat);
    const converted = new Set();
    for (const order of conversions) {
      const target = this.byId.get(order.id);
      if (!target.alive || !this.byId.get(order.actorId).alive || target.role === order.role ||
          wolfBody(target) || converted.has(target.id) || this.warded(target.id)) continue;
      this.changeRole(target, order.role);
      converted.add(target.id);
    }
    for (const aim of batch.knights) {
      const candidates = this.living().filter(wolfBody);
      this.kill(batch, candidates.find((p) => p.id === aim) ?? this.pick(candidates), "KNIGHT_COUNTER");
      this.resolveDeaths(batch);
    }
    const victim = batch.deaths.find((d) => d.pack && d.cause === "WOLF_BITE");
    if (victim) {
      for (const mimic of this.living().filter((p) => p.role === "wolf_mimic" && !q.blocked.has(p.id))) {
        mimic.kit.mask = victim.role;
        this.event("DISGUISE_CHANGED", { role: victim.role }, [mimic.id]);
      }
    }
    const dead = new Set(batch.deaths.map((d) => d.id));
    for (const feed of q.feeds) {
      const p = this.byId.get(feed.actorId);
      if (p.alive && p.kit === feed.kit && dead.has(feed.id)) {
        p.kit.extraLives++;
        this.event("LIFE_GAINED", { lives: p.kit.extraLives }, [p.id]);
      }
    }

    this.enter(F.MORNING_REPORT);
    this.publishDeaths(batch);
    for (const id of new Set(q.revives)) {
      const p = this.byId.get(id);
      if (p.alive) continue;
      p.alive = true;
      this.event("REVIVED", { id });
    }
    this.event("DAWN", { deaths: batch.deaths.map((d) => d.id) });
    this.ctx = null;
    this.jails.clear();
    this.result = this.outcome();
  }

  dayAction(p, row) {
    const [id, second] = row.targets;
    const t = this.byId.get(id);
    this.use(row);
    switch (row.key) {
      case "reveal":
        p.kit.mayor = true;
        this.event("DOUBLE_VOTE_REVEALED", { id: p.id, role: row.echoFrom ? null : "mayor" });
        break;
      case "holy": {
        const batch = newBatch();
        const hitWolf = wolfBody(t);
        this.kill(batch, hitWolf ? t : p, hitWolf ? "HOLY_VERDICT" : "HOLY_BACKLASH");
        this.resolveDeaths(batch);
        this.publishDeaths(batch);
        this.result = this.outcome();
        if (this.result) this.end();
        else this.maybeEarlyVote();
        break;
      }
      case "double_trial":
        this.day.rounds = 2;
        this.event("DOUBLE_TRIAL");
        break;
      case "silver":
        this.silverNight = this.night + 1;
        this.event("SILVER_DECLARED", { night: this.silverNight });
        break;
      case "cancel_trial":
        this.day.cancelled = true;
        this.day.votes.clear();
        this.day.forced.clear();
        this.event("TRIAL_CANCELLED");
        if (this.phase === F.DAY_VOTING) this.nextNightOrDraw();
        break;
      case "jail":
        this.day.jails.set(p.id, id);
        break;
      case "substitute":
        p.kit.substituteDay = this.night;
        break;
      case "hide_votes":
        this.day.shadow = true;
        this.event("VOTES_HIDDEN");
        break;
      case "force_vote":
        this.day.forced.set(id, second);
        this.event("VOTE_COMPELLED", { targetId: second }, [id]);
        if (this.phase === F.DAY_VOTING) this.logVote(t);
        break;
      default:
        invalid("UNHANDLED_DAY_SKILL");
    }
  }

  setWill(id, { phaseId, text, recipient = null } = {}) {
    const p = this.active(id, phaseId);
    if (typeof text !== "string" || text.length > 600) invalid("INVALID_WILL");
    if (recipient !== null && (p.role !== "messenger" || recipient === p.id || !this.byId.has(recipient))) {
      invalid("INVALID_WILL_RECIPIENT");
    }
    const clean = text.trim();
    p.will = clean ? { text: clean, recipient } : null;
  }

  earlyVote(id, { phaseId } = {}) {
    this.active(id, phaseId);
    if (this.phase !== F.DAY_DISCUSSION || this.day.cancelled) invalid("NOT_DISCUSSING");
    this.day.early.add(id);
    this.maybeEarlyVote();
  }

  earlyCount() {
    return this.living().filter((p) => this.day.early.has(p.id)).length;
  }

  maybeEarlyVote() {
    if (this.phase === F.DAY_DISCUSSION && !this.day.cancelled &&
        this.earlyCount() > this.living().length / 2) this.enter(F.DAY_VOTING);
  }

  effectiveVote(p) {
    if (!p.alive) return null;
    const forced = this.day.forced.get(p.id);
    if (this.byId.get(forced)?.alive) return forced;
    const manual = this.day.votes.get(p.id);
    return this.byId.get(manual)?.alive ? manual : null;
  }

  logVote(p) {
    if (!this.day.shadow) {
      this.event("VOTE_CAST", {
        voterId: p.id, targetId: this.effectiveVote(p), weight: p.kit.mayor ? 2 : 1,
        round: this.day.round,
      });
    }
  }

  castVote(id, { phaseId, targetId } = {}) {
    const p = this.active(id, phaseId);
    if (this.phase !== F.DAY_VOTING) invalid("NOT_VOTING");
    if (targetId !== null && (typeof targetId !== "string" || targetId === id ||
        !this.byId.get(targetId)?.alive)) invalid("INVALID_BALLOT");
    this.day.votes.set(id, targetId);
    this.logVote(p);
  }

  tally() {
    const totals = new Map();
    const ballots = [];
    for (const p of this.living()) {
      const targetId = this.effectiveVote(p);
      if (!targetId) continue;
      const weight = p.kit.mayor ? 2 : 1;
      ballots.push({ voterId: p.id, targetId, weight });
      totals.set(targetId, (totals.get(targetId) ?? 0) + weight);
    }
    return {
      totals: [...totals].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count ||
        this.byId.get(a.id).seat - this.byId.get(b.id).seat),
      ballots: this.day.shadow ? null : ballots,
      shadow: this.day.shadow, round: this.day.round,
    };
  }

  execute() {
    this.enter(F.EXECUTION);
    const batch = newBatch();
    const nominee = this.byId.get(this.day.nominee);
    let personal = null;
    if (nominee?.alive) {
      const standIn = this.living().find((p) => p.id !== nominee.id && p.kit.substituteDay === this.night);
      const accused = standIn ?? nominee;
      if (standIn) {
        standIn.kit.substituteDay = 0;
        standIn.kit.used.add("substitute");
      }
      const bounties = this.players.filter((p) => p.role === "headhunter" && p.kit.bounty === accused.id);
      if (!standIn && accused.role === "jester") {
        personal = this.win("JESTER", [accused], true);
      } else if (!standIn && bounties.length) {
        personal = this.win("HEADHUNTER", bounties);
      }
      this.event("EXECUTION_RESULT", { nominatedId: nominee.id, executedId: accused.id });
      this.kill(batch, accused, "LYNCH");
      this.resolveDeaths(batch);
      this.publishDeaths(batch);
    } else {
      this.event("EXECUTION_RESULT", { nominatedId: null, executedId: null });
    }
    this.result = personal ?? this.outcome();
  }

  win(kind, members, exclusive = false) {
    const ids = new Set(members.map((p) => p.id));
    if (!exclusive) {
      for (const p of this.living()) {
        if (p.role === "fallen_angel" && !p.loveTeam) ids.add(p.id);
      }
    }
    return { kind, winnerIds: [...ids] };
  }

  outcome() {
    const live = this.living();
    if (!live.length) return this.win("DRAW", []);
    const villages = live.filter((p) => this.side(p) === V);
    const wolves = live.filter((p) => this.side(p) === W);
    const hasPack = wolves.some(wolfBody);
    const vampires = live.filter((p) => this.side(p) === A);
    const couples = live.filter((p) => p.loveTeam);
    const independents = live.filter((p) => !p.loveTeam && LONE_THREATS.has(p.role));
    const rivals = live.filter((p) => p.role !== "fallen_angel" || p.loveTeam);
    const noRivalThreats = !vampires.length && !couples.length && !independents.length;
    if (hasPack && noRivalThreats && wolves.length * 2 >= live.length) {
      return this.win(W, this.players.filter((p) => this.side(p) === W));
    }
    if (villages.length && !hasPack && noRivalThreats) {
      return this.win(V, this.players.filter((p) => this.side(p) === V));
    }
    if (vampires.length && rivals.every((p) => this.side(p) === A)) {
      return this.win(A, this.players.filter((p) => this.side(p) === A));
    }
    if (couples.length === 2 && couples[0].loveTeam === couples[1].loveTeam &&
        rivals.every((p) => p.loveTeam === couples[0].loveTeam)) {
      return this.win("LOVERS", couples);
    }
    if (live.length === 1 && independents.includes(live[0])) return this.win("LAST_SURVIVOR", live);
    if ((!villages.length && !hasPack && noRivalThreats) || !rivals.length) return this.win("DRAW", []);
    return null;
  }

  end() {
    this.enter(F.ENDED);
    this.event("MATCH_ENDED", {
      ...this.result,
      roles: this.players.map((p) => ({ id: p.id, role: p.role, faction: this.side(p) })),
    });
  }

  nextNightOrDraw() {
    if (this.night >= this.maxNights) {
      this.result = this.win("DRAW", []);
      this.end();
    } else this.startNight();
  }

  advance(expected = this.phaseId) {
    if (expected !== this.phaseId || this.phase === F.ENDED) return false;
    switch (this.phase) {
      case F.LOBBY_COUNTDOWN:
        this.enter(F.ROLE_REVEAL);
        break;
      case F.ROLE_REVEAL:
        this.startNight();
        break;
      case F.NIGHT:
        if (this.step === PLAN) this.lockPlan();
        else this.finishNight();
        break;
      case F.MORNING_REPORT:
        if (this.result) this.end();
        else this.enter(F.DAY_DISCUSSION);
        break;
      case F.DAY_DISCUSSION:
        if (this.day.cancelled) this.nextNightOrDraw();
        else this.enter(F.DAY_VOTING);
        break;
      case F.DAY_VOTING: {
        const counts = this.tally();
        const [first, second] = counts.totals;
        this.day.nominee = first && first.count !== second?.count ? first.id : null;
        this.event("VOTE_RESULT", { ...counts, nominee: this.day.nominee });
        if (this.day.nominee) this.enter(F.LAST_WORDS);
        else this.execute();
        break;
      }
      case F.LAST_WORDS:
        this.execute();
        break;
      case F.EXECUTION:
        if (this.result) this.end();
        else if (this.day.round < this.day.rounds) {
          this.day.round++;
          this.day.nominee = null;
          this.day.votes.clear();
          this.day.forced.clear();
          this.enter(F.DAY_VOTING);
        } else this.nextNightOrDraw();
        break;
      default:
        invalid("UNKNOWN_PHASE");
    }
    return true;
  }

  maySpeakVillage(p) {
    return p.alive && !this.muted(p) &&
      ([F.DAY_DISCUSSION, F.DAY_VOTING].includes(this.phase) ||
        (this.phase === F.LAST_WORDS && this.day.nominee === p.id));
  }

  chatRecipients(id, channel, peerId = null) {
    const p = this.byId.get(id);
    if (!p || [F.LOBBY_COUNTDOWN, F.ENDED].includes(this.phase)) return [];
    const ids = (players) => players.map((q) => q.id);
    const atNight = this.phase === F.NIGHT;
    const mayGhost = (q) => !q.alive || (atNight && q.role === "medium" && !this.nightOff(q));
    switch (channel) {
      case "village":
        return this.maySpeakVillage(p) ? ids(this.living()) : [];
      case "whisper":
        return [F.DAY_DISCUSSION, F.DAY_VOTING].includes(this.phase) && this.maySpeakVillage(p) &&
          peerId !== id && this.byId.get(peerId)?.alive ? [id, peerId] : [];
      case "wolf":
        return atNight && p.alive && wolfBody(p) && !this.isJailed(id)
          ? ids(this.living().filter((q) => wolfBody(q) && !this.isJailed(q.id))) : [];
      case "ghost":
        return mayGhost(p) ? ids(this.players.filter(mayGhost)) : [];
      case "jail":
        return atNight && p.alive && this.byId.get(peerId)?.alive &&
          (this.jails.get(id) === peerId || this.jails.get(peerId) === id) ? [id, peerId] : [];
      default:
        return [];
    }
  }

  viewFor(viewerId = null, after = 0) {
    const p = this.byId.get(viewerId);
    const visible = this.log.filter((e) => e.to === null || (p && e.to.includes(p.id)));
    const cursor = visible.length;
    const start = Number.isSafeInteger(after) && after >= 0 && after <= cursor ? after : 0;
    const revealed = this.phase !== F.LOBBY_COUNTDOWN;
    const atNight = this.phase === F.NIGHT;
    const wolfIds = p && (wolfBody(p) || p.role === "minion") ?
      this.living().filter((q) => wolfBody(q) && q.id !== p.id).map((q) => q.id) : [];
    const vampireIds = p?.role === "vampire" ?
      this.living().filter((q) => q.role === "vampire" && q.id !== p.id).map((q) => q.id) : [];
    const snapshot = {
      phase: this.phase, phaseId: this.phaseId, step: this.step, night: this.night,
      rules: { uniqueSpecials: this.uniqueSpecials },
      players: this.players.map(({ id, name, seat, bot, alive }) => ({ id, name, seat, bot, alive })),
      round: this.day?.round ?? 0,
      nominee: this.day?.nominee ?? null,
      trialCancelled: this.day?.cancelled ?? false,
      earlyVotes: this.phase === F.DAY_DISCUSSION ? this.earlyCount() : 0,
      voting: this.phase === F.DAY_VOTING ? this.tally() : null,
      result: this.phase === F.ENDED ? this.result : null,
      cursor,
      events: visible.slice(start).map(({ type, data, night, phase }, i) => ({
        seq: start + i + 1, type, data, night, phase,
      })),
      self: p ? {
        id: p.id, alive: p.alive, role: revealed ? shownRole(p) : null,
        faction: revealed ? this.side(p) : null,
        allies: revealed ? [...new Set([...wolfIds, ...vampireIds, p.partner].filter(Boolean))] : [],
        partner: revealed ? p.partner : null,
        bounty: revealed ? p.kit.bounty : null,
        jailed: atNight && this.isJailed(p.id),
        jailPeers: atNight ? this.living().filter((q) =>
          this.jails.get(p.id) === q.id || this.jails.get(q.id) === p.id).map((q) => q.id) : [],
        muted: this.muted(p), maySpeakVillage: this.maySpeakVillage(p),
        canVote: p.alive && this.phase === F.DAY_VOTING,
        canEarlyVote: p.alive && this.phase === F.DAY_DISCUSSION && !this.day.cancelled && !this.day.early.has(p.id),
        effectiveVote: this.phase === F.DAY_VOTING ? this.effectiveVote(p) : null,
        forcedVote: this.phase === F.DAY_VOTING && this.byId.get(this.day.forced.get(p.id))?.alive ?
          this.day.forced.get(p.id) : null,
        will: p.will,
        actions: this.actionsFor(p),
        selections: [...this.pending.values()].filter((row) => row.actorId === p.id)
          .map(({ action, slot, targets }) => ({ action, slot, targets })),
      } : null,
    };
    return structuredClone(snapshot);
  }
}
