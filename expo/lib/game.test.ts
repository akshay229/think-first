import { describe, expect, it } from "bun:test";
import { QUESTIONS, QUESTION_CATEGORIES } from "@/data/questions";
import {
  calculateScore,
  calendarDayDifference,
  completeSessionData,
  createDefaultGameData,
  getAccuracy,
  getVisibleStreak,
  makeSession,
} from "@/lib/game";
import { sanitizeGameData } from "@/lib/storage";

describe("Think First question bank", () => {
  it("contains 60 unique, complete questions with five category shares in the requested proportions", () => {
    expect(QUESTIONS).toHaveLength(60);
    expect(new Set(QUESTIONS.map((question) => question.id)).size).toBe(60);
    expect(QUESTION_CATEGORIES.map((category) => QUESTIONS.filter((question) => question.category === category).length)).toEqual([
      15, 15, 12, 9, 9,
    ]);
    for (const question of QUESTIONS) {
      expect(question.options).toHaveLength(4);
      expect(Number.isInteger(question.answerIndex) && question.answerIndex >= 0 && question.answerIndex < 4).toBe(true);
      expect(question.prompt.length).toBeGreaterThan(15);
      expect(question.explanation.length).toBeGreaterThan(20);
      expect(question.takeaway.length).toBeGreaterThan(10);
    }
  });
});

describe("session rules", () => {
  it("chooses five distinct questions from the requested category", () => {
    const session = makeSession("Fact or Myth", [], () => 0.37, 1_000);
    expect(session?.questionIds).toHaveLength(5);
    expect(new Set(session?.questionIds).size).toBe(5);
    expect(session?.questionIds.every((id) => QUESTIONS.find((item) => item.id === id)?.category === "Fact or Myth")).toBe(true);
  });

  it("avoids recently answered questions when five unseen choices remain", () => {
    const recent = QUESTIONS.filter((question) => question.category === "Everyday Science")
      .slice(0, 10)
      .map((question) => question.id);
    const session = makeSession("Everyday Science", recent, () => 0.21, 2_000);
    expect(session?.questionIds.some((id) => recent.includes(id))).toBe(false);
  });

  it("scores only selected answers against each question's correct option", () => {
    const questions = QUESTIONS.slice(0, 5);
    const answers = questions.map((question, index) => (index < 3 ? question.answerIndex : (question.answerIndex + 1) % 4));
    expect(calculateScore(questions, answers)).toBe(3);
    expect(getAccuracy(3, 5)).toBe(60);
    expect(getAccuracy(0, 0)).toBe(0);
  });

  it("records a completed five-question session once and rejects incomplete completion", () => {
    const session = makeSession("Mixed Challenge", [], () => 0.17, 3_000);
    if (!session) throw new Error("Expected a five-question session");
    expect(completeSessionData(createDefaultGameData(), session, "2026-12-25", "2026-12-25T12:00:00.000Z")).toBeNull();
    const answered = { ...session, answers: session.questionIds.map((id) => QUESTIONS.find((question) => question.id === id)?.answerIndex ?? 0) };
    const done = completeSessionData(createDefaultGameData(), answered, "2026-12-25", "2026-12-25T12:00:00.000Z");
    expect(done?.totalAnswered).toBe(5);
    expect(done?.totalCorrect).toBe(5);
    expect(done?.activeSession).toBeNull();
    expect(done?.recentSessions).toHaveLength(1);
  });

  it("increments streaks only for a newly completed consecutive calendar day", () => {
    expect(calendarDayDifference("2026-12-25", "2026-12-26")).toBe(1);
    expect(calendarDayDifference("2026-12-31", "2027-01-01")).toBe(1);
    expect(getVisibleStreak({ currentStreak: 4, lastPlayedDate: "2026-12-24" }, "2026-12-26")).toBe(0);

    const base = { ...createDefaultGameData(), currentStreak: 3, longestStreak: 4, lastPlayedDate: "2026-12-24" };
    const session = makeSession("Mixed Challenge", [], () => 0.13, 4_000);
    if (!session) throw new Error("Expected a five-question session");
    const answered = { ...session, answers: session.questionIds.map((id) => QUESTIONS.find((question) => question.id === id)?.answerIndex ?? 0) };
    expect(completeSessionData(base, answered, "2026-12-24")?.currentStreak).toBe(3);
    expect(completeSessionData(base, answered, "2026-12-25")?.currentStreak).toBe(4);
    expect(completeSessionData(base, answered, "2026-12-26")?.currentStreak).toBe(1);
  });

  it("drops malformed stored values while keeping safe defaults", () => {
    const data = sanitizeGameData({ currentStreak: -4, bestScore: 99, recentQuestionIds: ["missing-id"] });
    expect(data.currentStreak).toBe(0);
    expect(data.bestScore).toBe(5);
    expect(data.recentQuestionIds).toEqual([]);
    expect(data.activeSession).toBeNull();
  });
});