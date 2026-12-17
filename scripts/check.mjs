import { ROLES, SKILLS, TEAM } from "../roles.js";

const expectedRoles = [
  "villager",
  "seer",
  "apprentice",
  "aura",
  "detective",
  "guard",
  "hunter",
  "witch",
  "mayor",
  "elder",
  "cupid",
  "watcher",
  "priest",
  "medium",
  "judge",
  "smith",
  "peace_flute",
  "sleepwalker",
  "knight",
  "jailer",
  "scapegoat",
  "spirit",
  "drunk",
  "exorcist",
  "messenger",
  "tracker",
  "wolf",
  "alpha",
  "wolf_seer",
  "wolf_mage",
  "wolf_shadow",
  "wolf_rage",
  "wolf_mimic",
  "wolf_young",
  "wolf_nightmare",
  "wolf_silence",
  "wolf_puppet",
  "wolf_hidden",
  "sorcerer",
  "minion",
  "jester",
  "headhunter",
  "serial",
  "arsonist",
  "vampire",
  "doppel",
  "necromancer",
  "bomber",
  "cannibal",
  "fallen_angel",
];

const actualRoles = Object.keys(ROLES);

if (actualRoles.length !== 50) {
  throw new Error(`ROLE_COUNT_INVALID:${actualRoles.length}`);
}

for (const roleId of expectedRoles) {
  if (!Object.hasOwn(ROLES, roleId)) {
    throw new Error(`ROLE_MISSING:${roleId}`);
  }
}

for (const roleId of actualRoles) {
  const role = ROLES[roleId];

  if (!role.name || !role.description || !role.sound) {
    throw new Error(`ROLE_METADATA_INVALID:${roleId}`);
  }

  if (![TEAM.VILLAGE, TEAM.WOLVES, TEAM.NEUTRAL].includes(role.team)) {
    throw new Error(`ROLE_TEAM_INVALID:${roleId}`);
  }

  if (!Array.isArray(role.skills)) {
    throw new Error(`ROLE_SKILLS_INVALID:${roleId}`);
  }

  for (const skill of role.skills) {
    if (!Object.hasOwn(SKILLS, skill)) {
      throw new Error(`SKILL_MISSING:${roleId}:${skill}`);
    }
  }
}

const factions = new Map();

for (const role of Object.values(ROLES)) {
  factions.set(role.team, (factions.get(role.team) ?? 0) + 1);
}

if (factions.get(TEAM.VILLAGE) !== 26) {
  throw new Error(`VILLAGE_ROLE_COUNT_INVALID:${factions.get(TEAM.VILLAGE)}`);
}

if (factions.get(TEAM.WOLVES) !== 14) {
  throw new Error(`WOLF_ROLE_COUNT_INVALID:${factions.get(TEAM.WOLVES)}`);
}

if (factions.get(TEAM.NEUTRAL) !== 10) {
  throw new Error(`NEUTRAL_ROLE_COUNT_INVALID:${factions.get(TEAM.NEUTRAL)}`);
}

console.log("Role registry: 50 roles");
console.log(`Village: ${factions.get(TEAM.VILLAGE)}`);
console.log(`Wolves: ${factions.get(TEAM.WOLVES)}`);
console.log(`Neutral: ${factions.get(TEAM.NEUTRAL)}`);
console.log(`Skills: ${Object.keys(SKILLS).length}`);
console.log("Registry validation passed.");