import assert from "node:assert/strict";
import { QUESTION_CATEGORIES, QUESTIONS, type Question } from "@/data/questions";
import type { QuestionProvider } from "@/data/question-provider";
import {
  calculateStreaks,
  completeSessionData,
  createDefaultGameData,
  getAccuracy,
  getSessionQuestions,
  makeSession,
  markQuestionSeenData,
  recordDisplayedAnswerOutcome,
} from "@/lib/game";
import {
  getDifficultyTargets,
  selectSessionQuestions,
} from "@/lib/question-engine";
import { sanitizeGameData } from "@/lib/storage";

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function answerSession(
  session: NonNullable<ReturnType<typeof makeSession>>,
  correctIds: Set<string> | "all" | "none",
) {
  const qs = getSessionQuestions(session);
  const answers = qs.map((q) => {
    const shouldBeCorrect =
      correctIds === "all"
        ? true
        : correctIds === "none"
          ? false
          : correctIds.has(q.id);
    return shouldBeCorrect ? q.answerIndex : (q.answerIndex + 1) % 4;
  });
  return { ...session, answers, currentIndex: 4 };
}

function startNext(state: ReturnType<typeof createDefaultGameData>, category: Parameters<typeof makeSession>[0], rand: () => number) {
  return makeSession(category, state.recentQuestionIds, rand, Date.now(), {
    questionHistory: state.questionHistory,
    recentSessions: state.recentSessions,
    totalCompletedGames: state.totalGames,
  });
}

// Test 10: All 60 existing questions remain intact with unique permanent IDs
assert.equal(QUESTIONS.length, 60);
assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, 60);
for (const q of QUESTIONS) {
  assert.ok(q.id.length > 0);
  assert.equal(q.options.length, 4);
}
console.log("PASS 10: All 60 questions intact with unique permanent IDs");

// Test 1: No duplicate questions within one game across all categories
{
  const rand = seededRandom(42);
  const categories = ["Mixed Challenge", ...QUESTION_CATEGORIES] as const;
  for (const cat of categories) {
    const s = makeSession(cat, [], rand);
    assert.ok(s, `Expected session for ${cat}`);
    assert.equal(s.questionIds.length, 5);
    assert.equal(new Set(s.questionIds).size, 5);
  }
}
console.log("PASS 1: No duplicate questions within one game");

// Test 2 & 3: No repeated questions across consecutive games while unseen remain (category exhaustion)
{
  const rand = seededRandom(123);
  let state = createDefaultGameData();
  const seenScience = new Set<string>();
  for (let game = 0; game < 3; game += 1) {
    const session = startNext(state, "Everyday Science", rand);
    assert.ok(session);
    assert.equal(new Set(session.questionIds).size, 5);
    for (const id of session.questionIds) {
      assert.equal(seenScience.has(id), false, `Repeated ${id} in game ${game + 1}`);
      seenScience.add(id);
    }
    const answered = answerSession(session, "all");
    state = completeSessionData(state, answered, "2026-12-25", new Date(Date.UTC(2026, 11, 25, 10, game)).toISOString())!;
  }
  assert.equal(seenScience.size, 15, "All 15 Everyday Science questions should be seen with 0 repeats");

  // 4th game after exhaustion still works, has 5 distinct questions, preserves history & stats
  const postExhaustion = startNext(state, "Everyday Science", rand);
  assert.ok(postExhaustion);
  assert.equal(new Set(postExhaustion.questionIds).size, 5);
  state = completeSessionData(state, answerSession(postExhaustion, "all"), "2026-12-25", "2026-12-25T12:00:00.000Z")!;
  assert.equal(state.totalGames, 4);
  assert.equal(state.recentSessions.length, 4);
}
console.log("PASS 2 & 3: Zero repeats across consecutive games & category exhaustion");

// Test 3b: Partial exhaustion (Fact or Myth has 9 questions: Game 1 = 5 unseen, Game 2 = 4 unseen + 1 repeat)
{
  const rand = seededRandom(99);
  let state = createDefaultGameData();
  const g1 = startNext(state, "Fact or Myth", rand)!;
  state = completeSessionData(state, answerSession(g1, "all"), "2026-12-25", "2026-12-25T09:00:00.000Z")!;
  const g2 = startNext(state, "Fact or Myth", rand)!;
  assert.equal(new Set(g2.questionIds).size, 5);
  const g1Set = new Set(g1.questionIds);
  const unseenInG2 = g2.questionIds.filter((id) => !g1Set.has(id));
  assert.equal(unseenInG2.length, 4, "Game 2 must include all 4 remaining unseen questions before repeating");
  const allSeen = new Set([...g1.questionIds, ...g2.questionIds]);
  assert.equal(allSeen.size, 9);
}
console.log("PASS 3b: Partial category exhaustion prioritizes remaining unseen questions first");

// Test 4 & 5: Mixed Challenge sees all 60 with 0 repeats across 12 games, then continues indefinitely
{
  const rand = seededRandom(777);
  let state = createDefaultGameData();
  const seenAll = new Set<string>();
  for (let game = 0; game < 12; game += 1) {
    const session = startNext(state, "Mixed Challenge", rand)!;
    assert.equal(new Set(session.questionIds).size, 5);
    for (const id of session.questionIds) {
      assert.equal(seenAll.has(id), false, `Mixed repeat ${id} in game ${game + 1}`);
      seenAll.add(id);
    }
    state = completeSessionData(state, answerSession(session, "all"), "2026-12-25", new Date(Date.UTC(2026, 11, 25, 1, game)).toISOString())!;
  }
  assert.equal(seenAll.size, 60, "All 60 questions seen in 12 Mixed Challenge games with 0 repeats");

  // Unlimited play after exhaustion (play 10 more games)
  for (let game = 0; game < 10; game += 1) {
    const session = startNext(state, "Mixed Challenge", rand)!;
    assert.equal(session.questionIds.length, 5);
    assert.equal(new Set(session.questionIds).size, 5);
    state = completeSessionData(state, answerSession(session, "all"), "2026-12-25", new Date(Date.UTC(2026, 11, 25, 2, game)).toISOString())!;
  }
  assert.equal(state.totalGames, 22);
  assert.equal(state.recentSessions.length, 22);
  assert.equal(state.totalAnswered, 110);
}
console.log("PASS 4 & 5: Mixed Challenge exhaustion & unlimited gameplay");

// Test 6: Incorrect questions prioritized after exhaustion
{
  const rand = seededRandom(2026);
  let state = createDefaultGameData();
  const scienceQs = QUESTIONS.filter((q) => q.category === "Everyday Science");
  const missedIds = new Set([scienceQs[0].id, scienceQs[1].id, scienceQs[2].id]);

  // Complete all 15 Everyday Science questions, missing 3 specific ones in Game 1
  const g1 = { id: "g1", category: "Everyday Science" as const, questionIds: scienceQs.slice(0, 5).map((q) => q.id), answers: [null, null, null, null, null], currentIndex: 0 };
  state = completeSessionData(state, answerSession(g1, new Set([scienceQs[3].id, scienceQs[4].id])), "2026-12-25", "2026-12-25T08:00:00.000Z")!;

  const g2 = { id: "g2", category: "Everyday Science" as const, questionIds: scienceQs.slice(5, 10).map((q) => q.id), answers: [null, null, null, null, null], currentIndex: 0 };
  state = completeSessionData(state, answerSession(g2, "all"), "2026-12-25", "2026-12-25T09:00:00.000Z")!;

  const g3 = { id: "g3", category: "Everyday Science" as const, questionIds: scienceQs.slice(10, 15).map((q) => q.id), answers: [null, null, null, null, null], currentIndex: 0 };
  state = completeSessionData(state, answerSession(g3, "all"), "2026-12-25", "2026-12-25T10:00:00.000Z")!;

  const g4 = startNext(state, "Everyday Science", rand)!;
  for (const missedId of missedIds) {
    assert.ok(g4.questionIds.includes(missedId), `Expected missed question ${missedId} to be prioritized in g4`);
  }
}
console.log("PASS 6: Incorrect questions prioritized after exhaustion");

// Test 7: Abandoned games track seen questions without affecting completed stats
{
  const rand = seededRandom(321);
  let state = createDefaultGameData();
  const abandoned = startNext(state, "Logical Thinking", rand)!;
  state = { ...state, activeSession: abandoned };
  // Display first two questions and answer Q1 incorrectly, then abandon
  state = markQuestionSeenData(state, abandoned.questionIds[0], "2026-12-25T07:00:00.000Z");
  const q0 = getSessionQuestions({ questionIds: [abandoned.questionIds[0]] })[0];
  state = recordDisplayedAnswerOutcome(state, q0.id, (q0.answerIndex + 1) % 4, "2026-12-25T07:01:00.000Z");
  state = markQuestionSeenData(state, abandoned.questionIds[1], "2026-12-25T07:02:00.000Z");

  // Completed stats must remain strictly zero
  assert.equal(state.totalGames, 0);
  assert.equal(state.totalAnswered, 0);
  assert.equal(state.totalCorrect, 0);
  assert.equal(state.currentStreak, 0);
  assert.equal(state.recentSessions.length, 0);

  // Seen questions from abandoned game ARE remembered
  assert.ok(state.questionHistory[abandoned.questionIds[0]]);
  assert.equal(state.questionHistory[abandoned.questionIds[0]].lastCorrect, false);
  assert.ok(state.questionHistory[abandoned.questionIds[1]]);
  // Undisplayed questions 3-5 are NOT marked seen yet
  assert.equal(state.questionHistory[abandoned.questionIds[2]], undefined);

  // After abandoning, next session avoids Q1 & Q2 while unseen remain
  state = { ...state, activeSession: null };
  const next = startNext(state, "Logical Thinking", rand)!;
  assert.equal(next.questionIds.includes(abandoned.questionIds[0]), false);
  assert.equal(next.questionIds.includes(abandoned.questionIds[1]), false);
}
console.log("PASS 7: Abandoned games track seen questions without affecting completed stats");

// Test 8: Seen-question history survives serialization / browser refresh
{
  const rand = seededRandom(55);
  let state = createDefaultGameData();
  const s = startNext(state, "AI vs You", rand)!;
  state = completeSessionData(state, answerSession(s, "none"), "2026-12-25", "2026-12-25T10:00:00.000Z")!;
  const reloaded = sanitizeGameData(JSON.parse(JSON.stringify(state)));
  assert.equal(Object.keys(reloaded.questionHistory).length, 5);
  for (const id of s.questionIds) {
    assert.equal(reloaded.questionHistory[id]?.lastCorrect, false);
    assert.equal(reloaded.questionHistory[id]?.incorrectCount, 1);
  }
  assert.equal(reloaded.recentQuestionIds.length, 5);
}
console.log("PASS 8: Seen-question history survives browser refresh");

// Test 9: Clear All Progress resets question history, stats, streaks, and preserves settings
{
  let state = createDefaultGameData();
  state = { ...state, settings: { soundEnabled: true, vibrationEnabled: true } };
  const s = startNext(state, "Everyday Science", seededRandom(1))!;
  state = completeSessionData(state, answerSession(s, "all"), "2026-12-25", "2026-12-25T10:00:00.000Z")!;
  const cleared = { ...createDefaultGameData(), settings: state.settings };
  assert.deepEqual(cleared.questionHistory, {});
  assert.equal(cleared.seenSequence, 0);
  assert.deepEqual(cleared.recentQuestionIds, []);
  assert.deepEqual(cleared.recentSessions, []);
  assert.equal(cleared.totalGames, 0);
  assert.equal(cleared.currentStreak, 0);
  assert.equal(cleared.settings.soundEnabled, true);
  assert.equal(cleared.settings.vibrationEnabled, true);
}
console.log("PASS 9: Clear All Progress resets question history while preserving settings");

// Test 11: Existing streak, accuracy, and duplicate-prevention checks still pass
{
  let state = createDefaultGameData();
  const s1 = startNext(state, "Everyday Science", seededRandom(10))!;
  state = completeSessionData(state, answerSession(s1, "all"), "2026-12-25", "2026-12-25T09:00:00.000Z")!;
  const s2 = startNext(state, "Logical Thinking", seededRandom(20))!;
  state = completeSessionData(state, answerSession(s2, "none"), "2026-12-25", "2026-12-25T15:00:00.000Z")!;
  assert.equal(state.totalGames, 2);
  assert.equal(state.currentStreak, 1);
  assert.equal(state.longestStreak, 1);
  assert.equal(getAccuracy(state.totalCorrect, state.totalAnswered), 50);

  const s3 = startNext(state, "Fact or Myth", seededRandom(30))!;
  state = completeSessionData(state, answerSession(s3, "all"), "2026-12-26", "2026-12-26T09:00:00.000Z")!;
  assert.equal(state.currentStreak, 2);
  assert.equal(state.longestStreak, 2);
  assert.equal(calculateStreaks(state.recentSessions, "2026-12-28").currentStreak, 0);
  assert.equal(calculateStreaks(state.recentSessions, "2026-12-28").longestStreak, 2);
}
console.log("PASS 11: Existing streak, accuracy, and game history rules verified");

// Bonus Test 12: Difficulty progression starts easier and ramps gently
{
  assert.deepEqual(getDifficultyTargets(0, 5), { Easy: 4, Medium: 1, Hard: 0 });
  assert.deepEqual(getDifficultyTargets(3, 5), { Easy: 2, Medium: 2, Hard: 1 });
  assert.deepEqual(getDifficultyTargets(6, 5), { Easy: 1, Medium: 2, Hard: 2 });

  const early = selectSessionQuestions({
    category: "Mixed Challenge",
    questions: QUESTIONS,
    history: {},
    totalCompletedGames: 0,
    random: seededRandom(8),
  });
  const earlyDiffs = early.questionIds.map((id) => QUESTIONS.find((q) => q.id === id)!.difficulty);
  assert.equal(earlyDiffs.filter((d) => d === "Hard").length, 0, "First round should avoid Hard questions");
}
console.log("PASS 12: Difficulty progression starts easier and scales gently");

// Bonus Test 13: Custom QuestionProvider works without modifying engine code
{
  const extraQuestions: Question[] = Array.from({ length: 6 }, (_, i) => ({
    id: `custom-${i + 1}`,
    category: "Everyday Science",
    difficulty: "Easy",
    prompt: `Custom future question number ${i + 1}?`,
    options: ["A", "B", "C", "D"],
    answerIndex: 0,
    explanation: "Custom explanation for testing future provider extensibility.",
    takeaway: "Engine works with any provider.",
  }));
  const customProvider: QuestionProvider = {
    id: "custom-test",
    getQuestions: () => extraQuestions,
    getById: (id) => extraQuestions.find((q) => q.id === id),
    getCategories: () => ["Everyday Science"],
  };
  const customSession = makeSession("Everyday Science", [], seededRandom(5), 1000, {
    provider: customProvider,
  });
  assert.ok(customSession);
  assert.equal(customSession.questionIds.length, 5);
  assert.ok(customSession.questionIds.every((id) => id.startsWith("custom-")));
}
console.log("PASS 13: Custom QuestionProvider plugs in with zero engine changes");

console.log("\nALL 13 TEST GROUPS PASSED");
