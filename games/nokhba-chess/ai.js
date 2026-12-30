import { applyMove, getLegalMoves, isInCheck } from "./chess.js";

const VALUE = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
const MATE = 100000;

function colorOf(piece) {
  return piece === null ? null : piece === piece.toUpperCase() ? "w" : "b";
}

function evaluate(state) {
  let score = 0;
  for (let square = 0; square < 64; square++) {
    const piece = state.board[square];
    if (!piece) continue;
    const color = colorOf(piece);
    const type = piece.toLowerCase();
    const row = Math.floor(square / 8);
    const file = square % 8;
    const advance = color === "w" ? 6 - row : row - 1;
    const centerDistance = Math.abs(3.5 - file) + Math.abs(3.5 - row);
    let positional = 0;
    if (type === "p") positional = advance * 8 + (3.5 - Math.abs(3.5 - file)) * 2;
    if (type === "n" || type === "b") positional = (7 - centerDistance) * (type === "n" ? 7 : 4);
    if (type === "q") positional = (7 - centerDistance) * 2;
    const value = VALUE[type] + positional;
    score += color === "w" ? value : -value;
  }
  return score;
}

function moveOrder(state, move) {
  const victim = state.board[move.to];
  const attacker = state.board[move.from];
  let score = 0;
  if (victim) score += 10 * VALUE[victim.toLowerCase()] - VALUE[attacker.toLowerCase()];
  if (move.enPassant) score += 900;
  if (move.promotion) score += VALUE[move.promotion] - VALUE.p;
  if (move.castle) score += 40;
  return score;
}

function orderedMoves(state, moves) {
  return [...moves].sort((a, b) => moveOrder(state, b) - moveOrder(state, a));
}

function search(state, depth, alpha, beta, ply) {
  const moves = getLegalMoves(state);
  if (moves.length === 0) {
    if (!isInCheck(state, state.turn)) return 0;
    return -MATE + ply;
  }
  if (depth === 0) {
    const score = evaluate(state);
    return state.turn === "w" ? score : -score;
  }

  let best = -Infinity;
  for (const move of orderedMoves(state, moves)) {
    const score = -search(applyMove(state, move), depth - 1, -beta, -alpha, ply + 1);
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

/**
 * Return a legal move using a small deterministic alpha-beta search.
 * Difficulty levels are intentionally bounded for mobile browsers.
 */
export function chooseComputerMove(state, difficulty = "easy") {
  const depths = { easy: 1, medium: 2, hard: 3 };
  const depth = depths[difficulty] || depths.easy;
  const moves = orderedMoves(state, getLegalMoves(state));
  if (moves.length === 0) return null;

  let bestMove = moves[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  for (const move of moves) {
    const score = -search(applyMove(state, move), depth - 1, -Infinity, -alpha, 1);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    if (score > alpha) alpha = score;
  }
  return { ...bestMove };
}
