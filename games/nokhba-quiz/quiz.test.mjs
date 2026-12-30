import test from "node:test";
import assert from "node:assert/strict";
import { dailySeed, gradeAnswer, selectQuestions, seededShuffle } from "./quiz.js";

const bank = [
  { question: "سؤال أ", category: "science", options: ["أ", "ب"], answer: 1 },
  { question: "سؤال ب", category: "history", options: ["أ", "ب"], answer: 0 },
  { question: "سؤال ج", category: "science", options: ["أ", "ب"], answer: 0 }
];

test("seeded shuffle is repeatable and does not mutate its input", () => {
  const original = [1, 2, 3, 4, 5];
  assert.deepEqual(seededShuffle(original, 42), seededShuffle(original, 42));
  assert.deepEqual(original, [1, 2, 3, 4, 5]);
});

test("question selection respects category, count and valid answer indexes", () => {
  const chosen = selectQuestions(bank, { count: 5, category: "science", seed: 7 });
  assert.equal(chosen.length, 2);
  assert.ok(chosen.every(q => q.category === "science" && q.answer < q.options.length));
});

test("a complete ten-question category round can be selected", () => {
  const categoryBank = Array.from({ length: 10 }, (_, i) => ({
    question: "سؤال " + i, category: "science", options: ["أ", "ب"], answer: i % 2
  }));
  const chosen = selectQuestions(categoryBank, { count: 10, category: "science", seed: 2026 });
  assert.equal(chosen.length, 10);
  assert.ok(chosen.every(q => q.category === "science"));
});

test("daily seed follows the supplied local calendar date", () => {
  const date = new Date(2026, 11, 30, 23, 45, 0);
  assert.equal(dailySeed(date), 20261230);
});

test("correct answers reward streak and remaining time; wrong answers reset streak", () => {
  assert.deepEqual(gradeAnswer(bank[0], 1, 2, 15), { correct: true, points: 17, nextStreak: 3 });
  assert.deepEqual(gradeAnswer(bank[0], 0, 4, 20), { correct: false, points: 0, nextStreak: 0 });
});
