import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, legalTurnSequences } from "./engine.js";
import { chooseComputerSequence, evaluatePosition } from "./ai.js";

test("computer selects a complete legal sequence from supplied legal plans", () => {
  const state = createInitialState();
  const dice = [2, 5];
  const plans = legalTurnSequences(state, 1, dice);
  const choice = chooseComputerSequence(state, 1, dice, "advanced", plans);
  assert.ok(plans.some(plan => JSON.stringify(plan) === JSON.stringify(choice)));
  assert.equal(choice.length, plans[0].length);
});

test("computer returns no move when every move is blocked", () => {
  const state = createInitialState();
  state.board.fill(0);
  state.bar[1] = 1;
  state.board[23] = 2;
  const plans = legalTurnSequences(state, 1, [1]);
  assert.ok(plans.every(plan => plan.length === 0));
  assert.deepEqual(chooseComputerSequence(state, 1, [1], "advanced", plans), []);
});

test("position evaluation rewards a safer position for the same player", () => {
  const safe = createInitialState();
  const risky = createInitialState();
  safe.board.fill(0);
  risky.board.fill(0);
  safe.board[10] = -2;
  risky.board[10] = -1;
  risky.board[11] = 1;
  safe.board[11] = 1;
  assert.ok(evaluatePosition(safe, 1, "advanced") > evaluatePosition(risky, 1, "advanced"));
});

test("beginner, medium, and advanced levels all return legal choices", () => {
  const state = createInitialState();
  for (const level of ["beginner", "medium", "advanced"]) {
    const plans = legalTurnSequences(state, 1, [3, 4]);
    const choice = chooseComputerSequence(state, 1, [3, 4], level, plans);
    assert.ok(plans.some(plan => JSON.stringify(plan) === JSON.stringify(choice)));
  }
});
