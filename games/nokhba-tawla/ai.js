import { applyMove, legalTurnSequences, pipCount } from "./engine.js";

function countBlots(state, player) {
  const sign = player === 0 ? 1 : -1;
  return state.board.filter(value => value * sign === 1).length;
}

function madePoints(state, player) {
  const sign = player === 0 ? 1 : -1;
  return state.board.filter(value => value * sign >= 2).length;
}

function homeStrength(state, player) {
  const sign = player === 0 ? 1 : -1;
  const start = player === 0 ? 18 : 0;
  const end = player === 0 ? 24 : 6;
  let strength = 0;
  for (let point = start; point < end; point++) {
    if (state.board[point] * sign >= 2) strength += Math.min(4, Math.abs(state.board[point]));
  }
  return strength;
}

export function evaluatePosition(state, player, level = "medium") {
  const opponent = 1 - player;
  const pipAdvantage = pipCount(state, opponent) - pipCount(state, player);
  const offAdvantage = state.off[player] - state.off[opponent];
  const blotRisk = countBlots(state, player);
  const opponentBlots = countBlots(state, opponent);
  const made = madePoints(state, player);
  const home = homeStrength(state, player);
  const barAdvantage = state.bar[opponent] - state.bar[player];
  const weights = level === "advanced"
    ? { pip: 1, off: 28, blot: 11, hit: 9, made: 3, home: 2.5, bar: 12 }
    : { pip: 0.65, off: 20, blot: 6, hit: 5, made: 2, home: 1.2, bar: 7 };
  return pipAdvantage * weights.pip + offAdvantage * weights.off
    - blotRisk * weights.blot + opponentBlots * weights.hit
    + made * weights.made + home * weights.home + barAdvantage * weights.bar;
}

export function chooseComputerSequence(state, player, dice, level = "medium", suppliedPlans) {
  const plans = suppliedPlans?.length ? suppliedPlans : legalTurnSequences(state, player, dice);
  if (!plans.length) return [];
  if (level === "beginner") return plans[Math.floor(Math.random() * plans.length)];
  let bestScore = -Infinity;
  let best = [];
  for (const sequence of plans) {
    let next = state;
    for (const move of sequence) next = applyMove(next, player, move);
    const score = evaluatePosition(next, player, level);
    if (score > bestScore) {
      bestScore = score;
      best = [sequence];
    } else if (score === bestScore) {
      best.push(sequence);
    }
  }
  return best[Math.floor(Math.random() * best.length)];
}
