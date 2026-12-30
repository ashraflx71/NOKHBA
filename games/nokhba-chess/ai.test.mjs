import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, getLegalMoves, parseSquare, playMove } from "./chess.js";
import { chooseComputerMove } from "./ai.js";

test("computer returns a legal move in the starting position at every level", () => {
  for (const difficulty of ["easy", "medium", "hard"]) {
    const state = createInitialState();
    const move = chooseComputerMove(state, difficulty);
    assert.ok(move);
    assert.ok(getLegalMoves(state).some(candidate =>
      candidate.from === move.from && candidate.to === move.to &&
      (candidate.promotion || null) === (move.promotion || null)
    ));
  }
});

test("computer returns null when the side to move has no legal moves", () => {
  const state = { board: Array(64).fill(null), turn: "b", castling: "", enPassant: -1, halfmove: 0, fullmove: 1 };
  state.board[parseSquare("a8")] = "k";
  state.board[parseSquare("c6")] = "K";
  state.board[parseSquare("b6")] = "Q";
  assert.equal(chooseComputerMove(state, "easy"), null);
});

test("computer search does not mutate the supplied position", () => {
  const state = createInitialState();
  const before = JSON.stringify(state);
  chooseComputerMove(state, "medium");
  assert.equal(JSON.stringify(state), before);
});

test("computer-selected move can be applied by the official chess engine", () => {
  const state = createInitialState();
  const move = chooseComputerMove(state, "easy");
  const result = playMove(state, move.from, move.to, move.promotion || "q");
  assert.equal(result.error, null);
  assert.equal(result.state.turn, "b");
});
