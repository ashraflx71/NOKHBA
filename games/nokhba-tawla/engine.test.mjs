import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, legalTurnSequences, applyMove, hasWon, allInHome, pipCount } from "./engine.js";

test("initial Egyptian tawla position has fifteen checkers per side", () => {
  const s = createInitialState();
  assert.equal(s.board.reduce((n, x) => n + Math.max(0, x), 0), 15);
  assert.equal(s.board.reduce((n, x) => n + Math.max(0, -x), 0), 15);
  assert.deepEqual(s.bar, [0, 0]);
  assert.deepEqual(s.off, [0, 0]);
});

test("normal turn uses both dice and returns legal moves", () => {
  const s = createInitialState();
  const plans = legalTurnSequences(s, 0, [3, 4]);
  assert.ok(plans.length > 0);
  assert.ok(plans.every(p => p.length === 2));
  for (const plan of plans) {
    let current = s;
    for (const move of plan) current = applyMove(current, 0, move);
  }
});

test("a checker on the bar must enter before other checkers move", () => {
  const s = createInitialState();
  s.bar[0] = 1;
  const plans = legalTurnSequences(s, 0, [1]);
  assert.ok(plans.every(p => p.length === 1 && p[0].from === null));
});

test("a blocked bar entry cannot be played", () => {
  const s = createInitialState();
  s.board.fill(0);
  s.bar[0] = 1;
  s.board[0] = -2;
  const plans = legalTurnSequences(s, 0, [1]);
  assert.equal(plans.length, 1);
  assert.equal(plans[0].length, 0);
});

test("landing on a single opposing checker hits it to the bar", () => {
  const s = createInitialState();
  s.board.fill(0);
  s.board[4] = 1;
  s.board[5] = -1;
  const next = applyMove(s, 0, { from: 4, to: 5, die: 1 });
  assert.equal(next.board[4], 0);
  assert.equal(next.board[5], 1);
  assert.equal(next.bar[1], 1);
});

test("two opposing checkers block a point", () => {
  const s = createInitialState();
  s.board.fill(0);
  s.board[4] = 1;
  s.board[5] = -2;
  assert.equal(legalTurnSequences(s, 0, [1])[0].length, 0);
});

test("bearing off is allowed only after all checkers reach the home board", () => {
  const s = createInitialState();
  s.board.fill(0);
  s.board[23] = 1;
  s.off[0] = 14;
  assert.equal(allInHome(s, 0), true);
  const plans = legalTurnSequences(s, 0, [2]);
  assert.ok(plans.some(p => p[0]?.to === "off"));
  const won = applyMove(s, 0, plans.find(p => p[0]?.to === "off")[0]);
  assert.equal(hasWon(won, 0), true);
});

test("oversized die cannot bear off a farther checker while a nearer checker remains (player 0)", () => {
  const s = createInitialState();
  s.board.fill(0);
  s.board[20] = 1;
  s.board[23] = 1;
  s.off[0] = 13;
  const plans = legalTurnSequences(s, 0, [6]);
  assert.ok(plans.every(p => p[0]?.from !== 20 || p[0]?.to !== "off"));
  assert.ok(plans.some(p => p[0]?.from === 23 && p[0]?.to === "off"));
});

test("oversized die cannot bear off a farther checker while a nearer checker remains (player 1)", () => {
  const s = createInitialState();
  s.board.fill(0);
  s.board[3] = -1;
  s.board[0] = -1;
  s.off[1] = 13;
  const plans = legalTurnSequences(s, 1, [6]);
  assert.ok(plans.every(p => p[0]?.from !== 3 || p[0]?.to !== "off"));
  assert.ok(plans.some(p => p[0]?.from === 0 && p[0]?.to === "off"));
});

test("pip count is positive and decreases after a legal move toward home", () => {
  const s = createInitialState();
  const before = pipCount(s, 0);
  const next = applyMove(s, 0, { from: 0, to: 1, die: 1 });
  assert.ok(pipCount(next, 0) < before);
});
