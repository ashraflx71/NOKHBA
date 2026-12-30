export const JUMPS = Object.freeze({
  4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91,
  17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78
});

export function createGame(playerCount = 2, computerPlayers = []) {
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 4) {
    throw new RangeError("عدد اللاعبين يجب أن يكون من 2 إلى 4");
  }
  if (!Array.isArray(computerPlayers) || computerPlayers.some(
    (player) => !Number.isInteger(player) || player < 0 || player >= playerCount
  )) {
    throw new RangeError("قائمة لاعبي الكمبيوتر غير صحيحة");
  }
  return {
    positions: Array(playerCount).fill(0),
    current: 0,
    lastRoll: 0,
    winner: null,
    turns: 0,
    computerPlayers: [...new Set(computerPlayers)],
    message: "ارمِ النرد لتبدأ الرحلة!"
  };
}

function validateGameState(game) {
  if (!game || typeof game !== "object" || Array.isArray(game)) {
    throw new TypeError("حالة اللعبة غير صحيحة");
  }
  const { positions, current, lastRoll, winner, turns } = game;
  if (!Array.isArray(positions) || positions.length < 2 || positions.length > 4 ||
      !positions.every((position) => Number.isInteger(position) && position >= 0 && position <= 100)) {
    throw new TypeError("أماكن اللاعبين غير صحيحة");
  }
  if (!Number.isInteger(current) || current < 0 || current >= positions.length) {
    throw new TypeError("دور اللاعب الحالي غير صحيح");
  }
  if (!Number.isInteger(lastRoll) || lastRoll < 0 || lastRoll > 6) {
    throw new TypeError("قيمة النرد السابقة غير صحيحة");
  }
  if (!Number.isInteger(turns) || turns < 0) {
    throw new TypeError("عدد الأدوار غير صحيح");
  }
  if (winner !== null && (!Number.isInteger(winner) || winner < 0 ||
      winner >= positions.length || positions[winner] !== 100)) {
    throw new TypeError("بيانات الفائز غير صحيحة");
  }
}

export function rollTurn(game, roll) {
  validateGameState(game);
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) {
    throw new RangeError("قيمة النرد يجب أن تكون بين 1 و6");
  }
  if (game.winner !== null) throw new Error("انتهت اللعبة بالفعل");

  const next = { ...game, positions: [...game.positions], lastRoll: roll, turns: game.turns + 1 };
  const player = game.current;
  const from = next.positions[player];
  const target = from + roll;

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
    } else {
      next.message = `اللاعب ${player + 1} تقدم إلى المربع ${target}.`;
    }
  }
  next.current = (player + 1) % next.positions.length;
  return next;
}
