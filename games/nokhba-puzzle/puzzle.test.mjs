import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS, THEMES, makePuzzle, swapPieces, isSolved, makeArtwork } from "./puzzle.js";

test("all advertised levels create complete unique permutations", () => {
  for (const { rows, cols } of Object.values(LEVELS)) {
    const pieces = makePuzzle(rows, cols, () => 0.37);
    assert.equal(pieces.length, rows * cols);
    assert.deepEqual([...pieces].sort((a,b) => a-b), Array.from({length:rows*cols},(_,i)=>i));
    assert.equal(isSolved(pieces), false);
  }
});

test("shuffle remains a valid permutation at random source boundaries", () => {
  for (const randomValue of [0, Number.MIN_VALUE, 1 - Number.EPSILON]) {
    for (const { rows, cols } of Object.values(LEVELS)) {
      const pieces = makePuzzle(rows, cols, () => randomValue);
      assert.equal(pieces.length, rows * cols);
      assert.deepEqual([...pieces].sort((a,b) => a-b), Array.from({length:rows*cols},(_,i)=>i));
      assert.equal(isSolved(pieces), false);
    }
  }
});

test("shuffle rejects invalid random sources and out-of-range values", () => {
  assert.throws(() => makePuzzle(3, 4, null), TypeError);
  for (const invalid of [-0.01, 1, NaN, Infinity, -Infinity]) {
    assert.throws(() => makePuzzle(3, 4, () => invalid), RangeError);
  }
});

test("puzzle rejects invalid dimensions", () => {
  assert.throws(() => makePuzzle(1, 4), RangeError);
  assert.throws(() => makePuzzle(20, 20), RangeError);
});

test("swapping two positions is immutable and reversible", () => {
  const original = [2, 0, 1, 3];
  const swapped = swapPieces(original, 0, 1);
  assert.deepEqual(original, [2, 0, 1, 3]);
  assert.deepEqual(swapped, [0, 2, 1, 3]);
  assert.deepEqual(swapPieces(swapped, 0, 1), original);
  assert.deepEqual(swapPieces(original, 0, 0), original);
});

test("solved state is detected exactly", () => {
  assert.equal(isSolved([0,1,2,3]), true);
  assert.equal(isSolved([1,0,2,3]), false);
  assert.equal(isSolved(null), false);
});

test("original artwork is available for every theme without external image URLs", () => {
  for (const key of Object.keys(THEMES)) {
    const artwork = makeArtwork(key);
    assert.match(artwork, /^data:image\/svg\+xml/);
    assert.match(decodeURIComponent(artwork), /<svg/);
  }
});
