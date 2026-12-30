export const CAPACITY = 4;
export const COLORS = ["#e7b84b", "#4e9ed6", "#d96c75", "#72b58a", "#a88bd6", "#df9254"];
export const COLOR_NAMES = ["ذهبي", "أزرق", "وردي", "أخضر", "بنفسجي", "برتقالي"];

export function solvedTubes(colorCount = 4) {
  return [
    ...Array.from({ length: colorCount }, (_, color) => Array(CAPACITY).fill(color)),
    [], []
  ];
}

export function cloneTubes(tubes) {
  return tubes.map(tube => tube.slice());
}

export function canPour(tubes, from, to) {
  if (!Array.isArray(tubes) || from === to || !tubes[from]?.length || !tubes[to] || tubes[to].length >= CAPACITY) return false;
  const sourceColor = tubes[from][tubes[from].length - 1];
  const target = tubes[to];
  return target.length === 0 || target[target.length - 1] === sourceColor;
}

export function pour(tubes, from, to) {
  if (!canPour(tubes, from, to)) return null;
  const next = cloneTubes(tubes);
  const color = next[from].pop();
  next[to].push(color);
  return next;
}

export function isSolved(tubes) {
  return Array.isArray(tubes) && tubes.every(tube =>
    tube.length === 0 || (tube.length === CAPACITY && tube.every(color => color === tube[0]))
  );
}

// Reverse only moves whose undo is legal under the normal color-matching rule.
// This creates mixed tubes while preserving a known path back to the solved state.
export function makePuzzle(random = Math.random, steps = 32, colorCount = 4) {
  const tubes = solvedTubes(colorCount);
  let previous = null;
  for (let step = 0; step < steps; step++) {
    const moves = [];
    for (let from = 0; from < tubes.length; from++) {
      const source = tubes[from];
      if (!source.length) continue;
      const color = source[source.length - 1];
      if (source.length > 1 && source[source.length - 2] !== color) continue;
      for (let to = 0; to < tubes.length; to++) {
        if (from === to || tubes[to].length >= CAPACITY) continue;
        if (previous && previous.from === to && previous.to === from) continue;
        moves.push({ from, to, mixed: tubes[to].length > 0 && tubes[to][tubes[to].length - 1] !== color });
      }
    }
    if (!moves.length) break;
    const mixedMoves = moves.filter(move => move.mixed);
    const choices = mixedMoves.length ? mixedMoves : moves;
    const move = choices[Math.floor(random() * choices.length)];
    const color = tubes[move.from].pop();
    tubes[move.to].push(color);
    previous = move;
  }
  return tubes;
}
