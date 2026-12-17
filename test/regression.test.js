import test from "node:test";
import assert from "node:assert/strict";
import { Match, PHASE, STEP } from "../roles.js";

function createRoster() {
  return [
    { id: "p1", name: "An" },
    { id: "p2", name: "Bình" },
    { id: "p3", name: "Chi" },
    { id: "p4", name: "Dũng" },
    { id: "p5", name: "Hà" },
  ];
}

function createNightMatch() {
  const match = new Match({
    players: createRoster(),
    deck: ["witch", "villager", "guard", "wolf", "seer"],
    shuffle: false,
    rng: () => 0,
  });

  assert.equal(match.advance(1), true);
  assert.equal(match.phase, PHASE.ROLE_REVEAL);

  assert.equal(match.advance(2), true);
  assert.equal(match.phase, PHASE.NIGHT);
  assert.equal(match.step, STEP.PLAN);

  return match;
}

test("mỗi kỹ năng PLAN chỉ xử lý một lần trong một đêm", () => {
  const match = createNightMatch();
  const phaseId = match.phaseId;

  match.submit("p1", {
    phaseId,
    action: "pass",
    slot: "role",
  });

  match.submit("p3", {
    phaseId,
    action: "ward",
    targets: ["p2"],
  });

  match.submit("p4", {
    phaseId,
    action: "hunt",
    targets: ["p2"],
  });

  match.submit("p5", {
    phaseId,
    action: "inspect",
    targets: ["p4"],
  });

  assert.equal(match.nightReady(), true);

  assert.equal(match.advance(match.phaseId), true);
  assert.equal(match.phase, PHASE.NIGHT);
  assert.equal(match.step, STEP.POTIONS);

  const witchPotion = match.actionsFor(match.byId.get("p1"))
    .find((action) => action.key === "save");

  assert.ok(witchPotion);
  assert.deepEqual(witchPotion.pools, [["p2"]]);

  match.submit("p1", {
    phaseId: match.phaseId,
    action: witchPotion.action,
    targets: ["p2"],
  });

  assert.equal(match.advance(match.phaseId), true);
  assert.equal(match.phase, PHASE.MORNING_REPORT);

  const seerIntel = match.log.filter((event) =>
    event.type === "INTEL" &&
    event.data.kind === "inspect" &&
    event.to?.includes("p5")
  );

  assert.equal(seerIntel.length, 1);

  const seerSkillEvents = match.log.filter((event) =>
    event.type === "SKILL_USED" &&
    event.data.action === "inspect" &&
    event.to?.includes("p5")
  );

  assert.equal(seerSkillEvents.length, 1);
  assert.equal(match.byId.get("p2").alive, true);
});

test("bộ lọc vai và kỹ năng không tạo mục tiêu trùng", () => {
  const match = new Match({
    players: createRoster(),
    deck: ["hunter", "villager", "guard", "wolf", "seer"],
    shuffle: false,
    rng: () => 0,
  });

  match.advance(1);
  match.advance(2);

  const guard = match.byId.get("p3");
  const actions = match.actionsFor(guard);
  const ward = actions.find((action) => action.key === "ward");

  assert.ok(ward);
  assert.equal(ward.pools.length, 1);
  assert.equal(new Set(ward.pools[0]).size, ward.pools[0].length);
});

test("lệnh cũ không được áp dụng sau khi phaseId thay đổi", () => {
  const match = createNightMatch();
  const oldPhaseId = match.phaseId;

  match.advance(oldPhaseId);

  assert.notEqual(match.phaseId, oldPhaseId);

  assert.throws(() => {
    match.submit("p1", {
      phaseId: oldPhaseId,
      action: "pass",
      slot: "role",
    });
  }, /STALE_PHASE/);
});