import test from "node:test";
import assert from "node:assert/strict";
import { SIZE, SHAPES, emptyBoard, canPlace, placeShape, hasAnyMove, randomShapes } from "./engine.js";

test("creates a clean ten by ten board", () => {
  const board = emptyBoard();
  assert.equal(board.length, SIZE);
  assert.ok(board.every(row => row.length === SIZE && row.every(cell => cell === 0)));
});

test("rejects out of bounds and occupied placements without mutating board", () => {
  const board = emptyBoard();
  board[0][0] = 1;
  const before = JSON.stringify(board);
  assert.equal(canPlace(board, SHAPES[1], 0, 0), false);
  assert.equal(canPlace(board, SHAPES[2], 9, 9), false);
  assert.equal(placeShape(board, SHAPES[1], 0, 0), null);
  assert.equal(JSON.stringify(board), before);
});

test("places a shape and awards its placed-cell count", () => {
  const result = placeShape(emptyBoard(), SHAPES[4], 2, 3);
  assert.ok(result);
  assert.equal(result.placed, 4);
  assert.equal(result.cleared, 0);
  assert.equal(result.board[2][3], 1);
  assert.equal(result.board[3][4], 1);
});

test("clears a completed row and column together", () => {
  const board = emptyBoard();
  for (let c = 0; c < SIZE; c++) if (c !== 0) board[0][c] = 1;
  for (let r = 0; r < SIZE; r++) if (r !== 0) board[r][0] = 1;
  const result = placeShape(board, SHAPES[0], 0, 0);
  assert.equal(result.cleared, 2);
  assert.equal(result.rows, 1);
  assert.equal(result.cols, 1);
  assert.ok(result.board.every(row => row[0] === 0));
  assert.ok(result.board[0].every(cell => cell === 0));
});

test("detects whether any shape can fit", () => {
  const board = emptyBoard();
  assert.equal(hasAnyMove(board, [SHAPES[8]]), true);
  const full = Array.from({ length: SIZE }, () => Array(SIZE).fill(1));
  assert.equal(hasAnyMove(full, [SHAPES[0]]), false);
});

test("random hand always contains three valid shapes", () => {
  const hand = randomShapes(() => 0.5);
  assert.equal(hand.length, 3);
  assert.ok(hand.every(shape => SHAPES.includes(shape)));
});
