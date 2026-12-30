import test from "node:test";
import assert from "node:assert/strict";
import { createSet, startRound, legalSides, placeTile, drawTile, passTurn, nextRound } from "./engine.js";

test("double-six set contains 28 unique tiles", () => {
  const set = createSet();
  assert.equal(set.length, 28);
  assert.equal(new Set(set.map(t => t.id)).size, 28);
});

test("deal sizes are correct for two to four players", () => {
  for (const count of [2,3,4]) {
    const s = startRound(count, () => 0.37);
    assert.equal(s.hands.length, count);
    assert.equal(s.hands.reduce((n,h)=>n+h.length,0), count === 2 ? 14 : count * 5);
    assert.equal(s.boneyard.length + s.hands.reduce((n,h)=>n+h.length,0), 28);
  }
});

test("rejects unsupported player counts", () => {
  assert.throws(() => startRound(1), RangeError);
  assert.throws(() => startRound(5), RangeError);
});

test("first legal placement establishes both ends and removes the tile", () => {
  const s = startRound(2, () => 0.21);
  const player = s.current;
  const tile = s.hands[player][0];
  assert.deepEqual(legalSides(s, player, tile.id), ["right"]);
  const next = placeTile(s, player, tile.id);
  assert.equal(next.chain.length, 1);
  assert.equal(next.hands[player].length, s.hands[player].length - 1);
});

test("matching tile can be placed on the left with correct orientation", () => {
  const s = startRound(2, () => 0.61);
  s.chain = [{a:2,b:5,id:"2-5"}];
  s.hands[s.current] = [{a:1,b:2,id:"1-2"}];
  const next = placeTile(s, s.current, "1-2", "left");
  assert.deepEqual(next.chain[0], {a:1,b:2,id:"1-2"});
});

test("draw adds one tile without changing turn when no legal move exists", () => {
  const s = startRound(2, () => 0.45);
  const player = s.current;
  s.chain = [{a:2,b:5,id:"2-5"}];
  s.hands[player] = [{a:0,b:0,id:"0-0"}];
  const n = s.hands[player].length;
  const next = drawTile(s, player);
  assert.equal(next.hands[player].length, n + 1);
  assert.equal(next.current, player);
  assert.equal(next.boneyard.length, s.boneyard.length - 1);
});

test("pass is blocked while boneyard has tiles", () => {
  const s = startRound(2, () => 0.45);
  assert.throws(() => passTurn(s, s.current));
});

test("pass is blocked when the current player still has a legal tile", () => {
  const s = startRound(2, () => 0.45);
  const player = s.current;
  s.boneyard = [];
  s.chain = [{a:2,b:5,id:"2-5"}];
  s.hands[player] = [{a:1,b:2,id:"1-2"}];
  assert.deepEqual(legalSides(s, player, "1-2"), ["left"]);
  assert.throws(() => passTurn(s, player), /قابلة للعب/);
});

test("pass is allowed when the current player has no legal tile and the boneyard is empty", () => {
  const s = startRound(2, () => 0.45);
  const player = s.current;
  s.boneyard = [];
  s.chain = [{a:2,b:5,id:"2-5"}];
  s.hands[player] = [{a:0,b:0,id:"0-0"}];
  const next = passTurn(s, player);
  assert.equal(next.current, (player + 1) % 2);
  assert.equal(next.passes, 1);
});

test("next round preserves match scores", () => {
  const s = startRound(2, () => 0.2);
  s.status = "round-over";
  s.scores = [35, 10];
  const n = nextRound(s, () => 0.4);
  assert.deepEqual(n.scores, [35,10]);
  assert.equal(n.status, "playing");
});


test("draw is blocked while the current player has a legal tile", () => {
  const s = startRound(2, () => 0.45);
  const player = s.current;
  s.chain = [{a:2,b:5,id:"2-5"}];
  s.hands[player] = [{a:1,b:2,id:"1-2"}];
  assert.deepEqual(legalSides(s, player, "1-2"), ["left"]);
  assert.throws(() => drawTile(s, player), /قابلة للعب/);
});

test("draw remains available when no tile can be played", () => {
  const s = startRound(2, () => 0.45);
  const player = s.current;
  s.chain = [{a:2,b:5,id:"2-5"}];
  s.hands[player] = [{a:0,b:0,id:"0-0"}];
  const next = drawTile(s, player);
  assert.equal(next.hands[player].length, 2);
  assert.equal(next.current, player);
});
