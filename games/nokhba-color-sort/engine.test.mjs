import test from "node:test";
import assert from "node:assert/strict";
import { CAPACITY, solvedTubes, canPour, pour, isSolved, makePuzzle, cloneTubes } from "./engine.js";

test("starts from four completed colors and two empty tubes", () => {
  const tubes = solvedTubes();
  assert.equal(tubes.length, 6);
  assert.equal(tubes.filter(t => t.length === 0).length, 2);
  assert.ok(isSolved(tubes));
});

test("allows pours only into empty or matching tubes with free capacity", () => {
  const tubes = [[0,1], [1], [], [2,2,2,2]];
  assert.equal(canPour(tubes, 0, 1), true);
  assert.equal(canPour(tubes, 0, 2), true);
  assert.equal(canPour(tubes, 0, 3), false);
  assert.equal(canPour(tubes, 1, 0), true);
  assert.equal(canPour(tubes, 0, 0), false);
});

test("pours exactly one top ball without mutating the original", () => {
  const tubes = [[0,1], [], [], []];
  const next = pour(tubes, 0, 1);
  assert.deepEqual(next[0], [0]);
  assert.deepEqual(next[1], [1]);
  assert.deepEqual(tubes[0], [0,1]);
});

test("detects solved and unsolved tube arrangements", () => {
  assert.equal(isSolved([[0,0,0,0], [], [1,1,1,1]]), true);
  assert.equal(isSolved([[0,0,1,1], [], [1,1,0,0]]), false);
  assert.equal(isSolved([[0,0,0], [], [1,1,1,1]]), false);
});

test("generates a mixed, capacity-safe puzzle with all balls present", () => {
  let seed = 123456;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const puzzle = makePuzzle(random, 40, 4);
  assert.equal(puzzle.length, 6);
  assert.ok(puzzle.every(t => t.length <= CAPACITY));
  assert.equal(puzzle.flat().length, 16);
  assert.equal(isSolved(puzzle), false);
  assert.ok(puzzle.some(t => new Set(t).size > 1), "scramble should create at least one mixed tube");
  for (let color = 0; color < 4; color++) {
    assert.equal(puzzle.flat().filter(ball => ball === color).length, CAPACITY);
  }
});

test("clone is independent", () => {
  const original = [[0,1], []];
  const copy = cloneTubes(original);
  copy[0].pop();
  assert.deepEqual(original, [[0,1], []]);
});
