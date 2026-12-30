export function dailySeed(date = new Date()) {
  const key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("");
  return Number(key);
}

export function seededShuffle(items, seed = 1) {
  const result = [...items];
  let state = (Number(seed) >>> 0) || 1;
  for (let i = result.length - 1; i > 0; i--) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    const j = (state >>> 0) % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function selectQuestions(bank, { count = 10, category = "all", seed = 1 } = {}) {
  if (!Array.isArray(bank) || !Number.isInteger(count) || count < 1) return [];
  const eligible = bank.filter(q =>
    q && typeof q.question === "string" &&
    Array.isArray(q.options) && q.options.length >= 2 &&
    Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length &&
    (category === "all" || q.category === category)
  );
  return seededShuffle(eligible, seed).slice(0, count);
}

export function gradeAnswer(question, choice, streak = 0, timeLeft = 0) {
  const correct = Number.isInteger(choice) && choice === question.answer;
  const safeStreak = Math.max(0, Math.min(5, Number(streak) || 0));
  const safeTime = Math.max(0, Math.min(20, Number(timeLeft) || 0));
  return {
    correct,
    points: correct ? 10 + safeStreak * 2 + Math.floor(safeTime / 5) : 0,
    nextStreak: correct ? safeStreak + 1 : 0
  };
}
