import test from "node:test";
import assert from "node:assert/strict";
import { createGame, rollTurn, JUMPS } from "./engine.js";
test("creates 2 to 4 players at start", () => {
  for (let n=2;n<=4;n++) assert.deepEqual(createGame(n).positions, Array(n).fill(0));
  assert.throws(() => createGame(1), RangeError);
});
test("climbs ladders and slides down snakes", () => {
  const ladder = rollTurn({...createGame(2), positions:[3,0]}, 1);
  assert.equal(ladder.positions[0], 14);
  const snake = rollTurn({...createGame(2), positions:[16,0]}, 1);
  assert.equal(snake.positions[0], 7);
});
test("requires an exact roll to reach 100", () => {
  const state=rollTurn({...createGame(2), positions:[96,0]}, 5);
  assert.equal(state.positions[0],96);
  assert.equal(state.current,1);
});
test("declares winner on exactly 100 and blocks further turns", () => {
  const state=rollTurn({...createGame(2), positions:[94,0]}, 6);
  assert.equal(state.winner,0);
  assert.throws(()=>rollTurn(state,2), /انتهت/);
});
test("validates dice and has configured jumps", () => {
  assert.throws(()=>rollTurn(createGame(),0),RangeError);
  assert.equal(JUMPS[28],84);
  assert.equal(JUMPS[99],78);
});
