import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore } from "../storage.js";
import { AIBot, parseIntent, rankFor } from "../aiBot.js";
import { Match, PHASE, ROLES } from "../roles.js";

const players = ["An", "Bình", "Chi", "Dũng", "Hà"].map((name, i) =>
  ({ id: `p${i + 1}`, name, seat: i + 1 }));

test("50 vai, vai ẩn không lộ và lệnh pha cũ bị từ chối", () => {
  assert.equal(Object.keys(ROLES).length, 50);
  const m = new Match({ players, deck: ["seer", "villager", "guard", "wolf", "villager"], shuffle: false });
  m.advance();
  assert.equal(m.viewFor("p1").self.role, "seer");
  assert.equal(Object.hasOwn(m.viewFor("p1").players[3], "role"), false);
  const oldPhase = m.phaseId;
  m.advance();
  assert.equal(m.phase, PHASE.NIGHT);
  assert.throws(() => m.submit("p1", { phaseId: oldPhase, action: "inspect", targets: ["p4"] }), /STALE_PHASE/);
  assert.deepEqual(m.chatRecipients("p2", "wolf"), []);
});

test("NLP đọc người được thuyết phục và mục tiêu riêng", () => {
  const intent = parseIntent("Số 2 tin tôi, số 4 là sói đấy!", players, "p1");
  assert.deepEqual(intent.addressed, ["p2"]);
  assert.equal(intent.proposal, "p4");
  assert.equal(parseIntent("Đừng vote số 3", players, "p1").proposal, null);
  assert.equal(rankFor(4000).difficulty, "nightmare");
  assert.equal(new AIBot({ id: "p2", difficulty: "hard" }).trustOf("p1"), 0);
});

test("ghi JSON song song không mất cập nhật", async () => {
  const dir = await mkdtemp(join(tmpdir(), "huyet-nguyet-"));
  try {
    const file = join(dir, "db.json");
    const db = await openStore(file);
    await Promise.all(Array.from({ length: 12 }, (_, i) =>
      db.edit((d) => { d.audit.push({ i }); })));
    const loaded = await openStore(file);
    assert.deepEqual(loaded.read((d) => d.audit.map((a) => a.i)),
      Array.from({ length: 12 }, (_, i) => i));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});