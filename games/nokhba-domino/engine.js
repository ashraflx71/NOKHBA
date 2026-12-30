export function createSet() {
  const tiles = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) tiles.push({ id: `${a}-${b}`, a, b });
  return tiles;
}

export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function startRound(playerCount = 2, random = Math.random) {
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 4) throw new RangeError("عدد اللاعبين من 2 إلى 4");
  const deck = shuffle(createSet(), random);
  const handSize = playerCount === 2 ? 7 : 5;
  const hands = Array.from({ length: playerCount }, (_, i) => deck.slice(i * handSize, (i + 1) * handSize));
  const boneyard = deck.slice(playerCount * handSize);
  let starter = 0;
  let best = -1;
  hands.forEach((hand, i) => hand.forEach(tile => {
    if (tile.a === tile.b && tile.a > best) { best = tile.a; starter = i; }
  }));
  if (best < 0) {
    hands.forEach((hand, i) => hand.forEach(tile => {
      const score = tile.a + tile.b;
      if (score > best) { best = score; starter = i; }
    }));
  }
  return { hands, boneyard, chain: [], current: starter, passes: 0, scores: Array(playerCount).fill(0), target: 100, status: "playing", winner: null, message: "ابدأ الجولة بأعلى دبل متاح." };
}

export function legalSides(state, player, tileId) {
  if (state.status !== "playing" || player !== state.current) return [];
  const tile = state.hands[player].find(t => t.id === tileId);
  if (!tile) return [];
  if (!state.chain.length) return ["right"];
  const left = state.chain[0].a;
  const right = state.chain[state.chain.length - 1].b;
  const sides = [];
  if (tile.a === left || tile.b === left) sides.push("left");
  if (tile.a === right || tile.b === right) sides.push("right");
  return sides;
}

export function placeTile(state, player, tileId, side = "right") {
  const sides = legalSides(state, player, tileId);
  if (!sides.includes(side)) throw new Error("هذه القطعة لا تطابق هذا الطرف");
  const next = structuredClone(state);
  const index = next.hands[player].findIndex(t => t.id === tileId);
  const tile = next.hands[player].splice(index, 1)[0];
  if (!next.chain.length) next.chain.push({ ...tile });
  else if (side === "left") {
    if (tile.b === next.chain[0].a) next.chain.unshift({ ...tile });
    else next.chain.unshift({ a: tile.b, b: tile.a, id: tile.id });
  } else {
    if (tile.a === next.chain[next.chain.length - 1].b) next.chain.push({ ...tile });
    else next.chain.push({ a: tile.b, b: tile.a, id: tile.id });
  }
  next.passes = 0;
  next.message = "حركة صحيحة. الدور ينتقل إلى اللاعب التالي.";
  if (!next.hands[player].length) finishRound(next, player);
  else next.current = (player + 1) % next.hands.length;
  return next;
}

export function drawTile(state, player) {
  if (state.status !== "playing" || player !== state.current || !state.boneyard.length) throw new Error("لا يمكن السحب الآن");
  if (state.hands[player].some(tile => legalSides(state, player, tile.id).length > 0)) throw new Error("لديك قطعة قابلة للعب؛ العبها قبل السحب.");
  const next = structuredClone(state);
  next.hands[player].push(next.boneyard.pop());
  next.message = "سحبت قطعة من المخزون.";
  return next;
}

export function passTurn(state, player) {
  if (state.status !== "playing" || player !== state.current || state.boneyard.length) throw new Error("لا يمكن تمرير الدور الآن");
  const canPlay = state.hands[player].some(tile => legalSides(state, player, tile.id).length > 0);
  if (canPlay) throw new Error("لديك قطعة قابلة للعب؛ ضعها قبل تمرير الدور.");
  const next = structuredClone(state);
  next.passes++;
  if (next.passes >= next.hands.length) {
    const totals = next.hands.map(hand => hand.reduce((sum, t) => sum + t.a + t.b, 0));
    const lowest = Math.min(...totals);
    const candidates = totals.map((v, i) => v === lowest ? i : -1).filter(i => i >= 0);
    const winner = candidates[0];
    finishRound(next, winner, totals.reduce((sum, v) => sum + v, 0) - totals[winner], "أُغلقت الجولة؛ فاز صاحب أقل نقاط متبقية.");
  } else {
    next.current = (player + 1) % next.hands.length;
    next.message = "لا توجد حركة متاحة. تم تمرير الدور.";
  }
  return next;
}

function finishRound(state, winner, explicitPoints, message) {
  const points = explicitPoints ?? state.hands.reduce((sum, hand, i) => i === winner ? sum : sum + hand.reduce((n, t) => n + t.a + t.b, 0), 0);
  state.scores[winner] += points;
  state.status = state.scores[winner] >= state.target ? "match-over" : "round-over";
  state.winner = winner;
  state.message = message || `فاز اللاعب ${winner + 1} بالجولة وحصل على ${points} نقطة.`;
}

export function nextRound(state, random = Math.random) {
  if (state.status === "playing" || state.status === "match-over") throw new Error("لا يمكن بدء جولة جديدة الآن");
  const next = startRound(state.hands.length, random);
  next.scores = [...state.scores];
  next.target = state.target;
  return next;
}

export function tilePips(tile) { return tile.a + tile.b; }
