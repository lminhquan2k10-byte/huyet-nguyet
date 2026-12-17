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
  constructor({ id, difficulty = "normal", personality = null