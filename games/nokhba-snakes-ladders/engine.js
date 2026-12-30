export const JUMPS = Object.freeze({
  4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91,
  17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78
});
export function createGame(playerCount = 2, computerPlayers = []) {
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 4) throw new RangeError("عدد اللاعبين يجب أن يكون من 2 إلى 4");
  return { positions: Array(playerCount).fill(0), current: 0, lastRoll: 0, winner: null, turns: 0, computerPlayers: [...computerPlayers], message: "ارمِ النرد لتبدأ الرحلة!" };
}
export function rollTurn(game, roll) {
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new RangeError("قيمة النرد يجب أن تكون بين 1 و6");
  if (game.winner !== null) throw new Error("انتهت اللعبة بالفعل");
  const next = { ...game, positions: [...game.positions], lastRoll: roll, turns: game.turns + 1 };
  const player = game.current, from = next.positions[player], target = from + roll;
  if (target > 100) {
    next.message = `اللاعب ${player + 1}: تحتاج إلى رقم مطابق للوصول إلى 100. بقيت في مكانك.`;
  } else {
    next.positions[player] = target;
    if (target === 100) {
      next.winner = player;
      next.message = `مبروك! اللاعب ${player + 1} وصل إلى المربع 100 وفاز!`;
      return next;
    }
    const jump = JUMPS[target];
    if (jump) {
      next.positions[player] = jump;
      next.message = jump > target
        ? `سُلّم رائع! صعدت من ${target} إلى ${jump}.`
        : `انتبه! ثعبان أعادك من ${target} إلى ${jump}.`;
    } else next.message = `اللاعب ${player + 1} تقدم إلى المربع ${target}.`;
  }
  next.current = (player + 1) % next.positions.length;
  return next;
}
