export const createInitialState = () => {
  const board = Array(24).fill(0);
  board[0] = 2; board[11] = 5; board[16] = 3; board[18] = 5;
  board[23] = -2; board[12] = -5; board[7] = -3; board[5] = -5;
  return { board, bar: [0, 0], off: [0, 0], turn: 0 };
};

const signOf = player => player === 0 ? 1 : -1;
const ownAt = (state, player, point) => state.board[point] * signOf(player) > 0;
const cloneState = state => ({ board: [...state.board], bar: [...state.bar], off: [...state.off], turn: state.turn });

function validateMoveInput(state, player, move) {
  if (player !== 0 && player !== 1) throw new RangeError("Player must be 0 or 1");
  if (!state || !Array.isArray(state.board) || state.board.length !== 24 ||
      !Array.isArray(state.bar) || state.bar.length !== 2 ||
      !Array.isArray(state.off) || state.off.length !== 2) {
    throw new TypeError("Invalid tawla state");
  }
  if (state.board.some(value => !Number.isInteger(value) || value < -15 || value > 15) ||
      state.bar.some(value => !Number.isInteger(value) || value < 0 || value > 15) ||
      state.off.some(value => !Number.isInteger(value) || value < 0 || value > 15)) {
    throw new RangeError("Invalid checker counts");
  }
  if (!move || typeof move !== "object" || !Number.isInteger(move.die) || move.die < 1 || move.die > 6) {
    throw new RangeError("Die must be an integer from 1 to 6");
  }
  if (move.from !== null && (!Number.isInteger(move.from) || move.from < 0 || move.from > 23)) {
    throw new RangeError("Invalid checker source");
  }
  if (move.to !== "off" && (!Number.isInteger(move.to) || move.to < 0 || move.to > 23)) {
    throw new RangeError("Invalid destination");
  }
}

export function allInHome(state, player) {
  if (state.bar[player] > 0) return false;
  const start = player === 0 ? 18 : 0;
  const end = player === 0 ? 24 : 6;
  for (let point = 0; point < 24; point++) {
    if (ownAt(state, player, point) && (point < start || point >= end)) return false;
  }
  return true;
}

function canBearOff(state, player, from, die) {
  if (!allInHome(state, player)) return false;
  const target = from + signOf(player) * die;
  if (target >= 0 && target < 24) return false;
  if (player === 0) {
    if (target < 24) return false;
    // An oversized die may bear off only from the farthest occupied point.
    for (let point = from + 1; point < 24; point++) if (ownAt(state, player, point)) return false;
  } else {
    if (target >= 0) return false;
    // Player 1 moves toward lower indexes, so check for farther checkers below.
    for (let point = 0; point < from; point++) if (ownAt(state, player, point)) return false;
  }
  return true;
}

export function applyMove(state, player, move) {
  validateMoveInput(state, player, move);
  const next = cloneState(state);
  const sign = signOf(player);
  let destination = move.to;
  if (move.from === null) {
    if (next.bar[player] < 1) throw new Error("No checker on the bar");
    destination = player === 0 ? move.die - 1 : 24 - move.die;
    if (move.to !== destination) throw new Error("Illegal entry destination");
    if (next.board[destination] * -sign >= 2) throw new Error("Blocked entry point");
    next.bar[player]--;
  } else {
    if (!ownAt(next, player, move.from)) throw new Error("Invalid checker source");
    if (destination === "off") {
      if (!canBearOff(next, player, move.from, move.die)) throw new Error("Illegal bear off");
      next.board[move.from] -= sign;
      next.off[player]++;
      return next;
    }
    const expected = move.from + sign * move.die;
    if (destination !== expected || expected < 0 || expected > 23) throw new Error("Illegal destination");
    next.board[move.from] -= sign;
  }
  if (next.board[destination] * -sign === 1) {
    next.board[destination] = 0;
    next.bar[1 - player]++;
  }
  next.board[destination] += sign;
  return next;
}

function candidateMoves(state, player, die) {
  const sign = signOf(player);
  const sources = state.bar[player] > 0 ? [null] : state.board
    .map((value, point) => value * sign > 0 ? point : -1)
    .filter(point => point >= 0);
  const moves = [];
  for (const from of sources) {
    if (from === null) {
      const to = player === 0 ? die - 1 : 24 - die;
      if (state.board[to] * -sign < 2) moves.push({ from: null, to, die });
      continue;
    }
    const to = from + sign * die;
    if (to >= 0 && to < 24) {
      if (state.board[to] * -sign < 2) moves.push({ from, to, die });
    } else if (canBearOff(state, player, from, die)) {
      moves.push({ from, to: "off", die });
    }
  }
  return moves;
}

export function legalTurnSequences(state, player, dice) {
  if (player !== 0 && player !== 1) return [];
  if (!state || !Array.isArray(state.board) || state.board.length !== 24 ||
      !Array.isArray(state.bar) || state.bar.length !== 2 ||
      !Array.isArray(state.off) || state.off.length !== 2) return [];
  if (!Array.isArray(dice) || dice.length < 1 || dice.length > 4 ||
      dice.some(d => !Number.isInteger(d) || d < 1 || d > 6)) return [];
  const results = [];
  const walk = (current, remaining, sequence) => {
    let found = false;
    const seen = new Set();
    for (let i = 0; i < remaining.length; i++) {
      const die = remaining[i];
      const rest = remaining.filter((_, index) => index !== i);
      for (const move of candidateMoves(current, player, die)) {
        const key = JSON.stringify([move.from, move.to, move.die]);
        if (seen.has(key)) continue;
        seen.add(key);
        found = true;
        walk(applyMove(current, player, move), rest, [...sequence, move]);
      }
    }
    if (!found) results.push(sequence);
  };
  walk(cloneState(state), [...dice], []);
  const maxLength = Math.max(0, ...results.map(sequence => sequence.length));
  let legal = results.filter(sequence => sequence.length === maxLength);
  if (dice.length === 2 && dice[0] !== dice[1] && maxLength === 1) {
    const high = Math.max(...dice);
    if (legal.some(sequence => sequence[0]?.die === high)) {
      legal = legal.filter(sequence => sequence[0]?.die === high);
    }
  }
  const unique = new Map();
  for (const sequence of legal) unique.set(JSON.stringify(sequence), sequence);
  return [...unique.values()];
}

export function hasWon(state, player) {
  return state.off[player] === 15;
}

export function pipCount(state, player) {
  const sign = signOf(player);
  let total = state.bar[player] * 25;
  for (let point = 0; point < 24; point++) {
    if (state.board[point] * sign > 0) {
      total += Math.abs(state.board[point]) * (player === 0 ? 24 - point : point + 1);
    }
  }
  return total;
}
