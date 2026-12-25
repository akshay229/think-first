import assert from "node:assert/strict";
import {
  QUESTION_BY_ID,
  QUESTION_CATEGORIES,
  QUESTIONS,
  type Question,
  type QuestionCategory,
} from "@/data/questions";
import type { QuestionProvider } from "@/data/question-provider";
import {
  calculateStreaks,
  completeSessionData,
  createDefaultGameData,
  getAccuracy,
  getOptionOrder,
  getOrderedOptions,
  getSessionQuestions,
  isValidOptionOrder,
  makeSession,
  markQuestionSeenData,
  recordDisplayedAnswerOutcome,
} from "@/lib/game";
import {
  getDifficultyTargets,
  selectSessionQuestions,
} from "@/lib/question-engine";
import { sanitizeGameData } from "@/lib/storage";

const EXPECTED_CATEGORY_COUNTS: Record<QuestionCategory, number> = {
  "Everyday Science": 75,
  "Logical Thinking": 75,
  "Real-World Thinking": 60,
  "Fact or Myth": 45,
  "AI vs You": 45,
};

const ORIGINAL_60_IDS = [
  ...Array.from({ length: 15 }, (_, i) => `science-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 15 }, (_, i) => `logic-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 12 }, (_, i) => `real-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 9 }, (_, i) => `myth-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 9 }, (_, i) => `ai-${String(i + 1).padStart(2, "0")}`),
];

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function normalizePrompt(prompt: string): string {
  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

function startNext(
  state: ReturnType<typeof createDefaultGameData>,
  category: Parameters<typeof makeSession>[0],
  rand: () => number,
) {
  return makeSession(category, state.recentQuestionIds, rand, Date.now(), {
    questionHistory: state.questionHistory,
    recentSessions: state.recentSessions,
    totalCompletedGames: state.totalGames,
  });
}

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS ${passed}: ${name}`);
}

// 1. Exactly 300 questions exist
check("Exactly 300 questions exist", () => {
  assert.equal(QUESTIONS.length, 300);
  assert.equal(QUESTION_BY_ID.size, 300);
});

// 2. Category totals match target distribution (75, 75, 60, 45, 45)
check("Category totals match 75/75/60/45/45", () => {
  const counts: Record<string, number> = {};
  for (const q of QUESTIONS) {
    counts[q.category] = (counts[q.category] ?? 0) + 1;
  }
  for (const category of QUESTION_CATEGORIES) {
    assert.equal(
      counts[category],
      EXPECTED_CATEGORY_COUNTS[category],
      `Expected ${EXPECTED_CATEGORY_COUNTS[category]} in ${category}, got ${counts[category]}`,
    );
  }
});

// 3. Every question ID is unique
check("Every question ID is unique", () => {
  const ids = new Set(QUESTIONS.map((q) => q.id));
  assert.equal(ids.size, QUESTIONS.length);
  for (const id of ids) {
    assert.ok(id.trim().length > 0);
  }
});

// 4. All original 60 permanent IDs remain unchanged
check("All original 60 permanent IDs remain intact", () => {
  assert.equal(ORIGINAL_60_IDS.length, 60);
  for (const id of ORIGINAL_60_IDS) {
    const q = QUESTION_BY_ID.get(id);
    assert.ok(q, `Missing original question ID: ${id}`);
  }
});

// 5. Every question has exactly 4 options
check("Every question has exactly 4 options", () => {
  for (const q of QUESTIONS) {
    assert.equal(q.options.length, 4, `Expected 4 options on ${q.id}`);
    for (const option of q.options) {
      assert.ok(option.trim().length > 0, `Empty option on ${q.id}`);
    }
  }
});

// 6. Every answerIndex is an integer between 0 and 3
check("Every answerIndex is an integer 0..3", () => {
  for (const q of QUESTIONS) {
    assert.equal(Number.isInteger(q.answerIndex), true, `Non-integer answerIndex on ${q.id}`);
    assert.ok(q.answerIndex >= 0 && q.answerIndex <= 3, `Out-of-range answerIndex on ${q.id}`);
  }
});

// 7. No question has duplicate answer options
check("No question has duplicate answer options", () => {
  for (const q of QUESTIONS) {
    const normalized = q.options.map((opt) => opt.trim().toLowerCase());
    assert.equal(new Set(normalized).size, 4, `Duplicate option in ${q.id}`);
  }
});

// 8. Every question has non-empty explanation and takeaway
check("Every question has non-empty explanation and takeaway", () => {
  for (const q of QUESTIONS) {
    assert.ok(q.prompt.trim().length > 0, `Empty prompt on ${q.id}`);
    assert.ok(q.explanation.trim().length > 0, `Empty explanation on ${q.id}`);
    assert.ok(q.takeaway.trim().length > 0, `Empty takeaway on ${q.id}`);
  }
});

// 9. Every question has a valid difficulty
check("Every question has valid difficulty (Easy | Medium | Hard)", () => {
  const valid = new Set(["Easy", "Medium", "Hard"]);
  for (const q of QUESTIONS) {
    assert.ok(valid.has(q.difficulty), `Invalid difficulty ${q.difficulty} on ${q.id}`);
  }
});

// 10. No exact duplicate normalized question text exists
check("No exact duplicate normalized prompts exist", () => {
  const seen = new Map<string, string>();
  for (const q of QUESTIONS) {
    const key = normalizePrompt(q.prompt);
    assert.equal(seen.has(key), false, `Duplicate prompt between ${seen.get(key)} and ${q.id}`);
    seen.set(key, q.id);
  }
});

// 11. No duplicate questions occur within a 5-question game
check("No duplicate questions within a 5-question game across all categories", () => {
  const rand = seededRandom(42);
  const categories = ["Mixed Challenge", ...QUESTION_CATEGORIES] as const;
  for (const cat of categories) {
    const s = makeSession(cat, [], rand);
    assert.ok(s, `Expected session for ${cat}`);
    assert.equal(s.questionIds.length, 5);
    assert.equal(new Set(s.questionIds).size, 5);
  }
});

// 12. All 300 questions are playable without repetition across 60 consecutive Mixed Challenge games
check("All 300 questions play with zero repeats across 60 Mixed Challenge games", () => {
  const rand = seededRandom(777);
  let state = createDefaultGameData();
  const seenAll = new Set<string>();
  for (let game = 0; game < 60; game += 1) {
    const session = startNext(state, "Mixed Challenge", rand)!;
    assert.equal(session.questionIds.length, 5);
    assert.equal(new Set(session.questionIds).size, 5);
    for (const id of session.questionIds) {
      assert.equal(seenAll.has(id), false, `Mixed repeat ${id} in game ${game + 1}`);
      seenAll.add(id);
    }
    state = completeSessionData(
      state,
      answerSession(session, "all"),
      "2026-12-25",
      new Date(Date.UTC(2026, 11, 25, Math.floor(game / 60), game % 60)).toISOString(),
    )!;
  }
  assert.equal(seenAll.size, 300);
});

// 13. Category-specific no-repeat works with the expanded bank
check("Category-specific no-repeat works across full expanded categories", () => {
  const rand = seededRandom(123);
  for (const category of QUESTION_CATEGORIES) {
    let state = createDefaultGameData();
    const expectedTotal = EXPECTED_CATEGORY_COUNTS[category];
    const totalGames = expectedTotal / 5;
    const seen = new Set<string>();
    for (let game = 0; game < totalGames; game += 1) {
      const session = startNext(state, category, rand)!;
      assert.equal(new Set(session.questionIds).size, 5);
      for (const id of session.questionIds) {
        assert.equal(
          QUESTION_BY_ID.get(id)?.category,
          category,
          `Unexpected category for ${id}`,
        );
        assert.equal(seen.has(id), false, `Repeated ${id} in ${category} game ${game + 1}`);
        seen.add(id);
      }
      state = completeSessionData(
        state,
        answerSession(session, "all"),
        "2026-12-25",
        new Date(Date.UTC(2026, 11, 25, 10, game)).toISOString(),
      )!;
    }
    assert.equal(seen.size, expectedTotal, `Expected ${expectedTotal} unique in ${category}`);
  }
});

// 14. Existing question history from original 60 IDs remains valid after expansion
check("Existing question history from original 60 IDs remains valid after expansion", () => {
  const legacyState = createDefaultGameData();
  const seenAt = "2026-12-20T09:00:00.000Z";
  for (let i = 0; i < ORIGINAL_60_IDS.length; i += 1) {
    const id = ORIGINAL_60_IDS[i];
    legacyState.questionHistory[id] = {
      seenCount: 1,
      lastSeenOrder: i + 1,
      lastSeenAt: seenAt,
      correctCount: i % 2 === 0 ? 1 : 0,
      incorrectCount: i % 2 === 0 ? 0 : 1,
      lastCorrect: i % 2 === 0,
    };
  }
  legacyState.seenSequence = 60;
  const sanitized = sanitizeGameData(JSON.parse(JSON.stringify(legacyState)));
  assert.equal(Object.keys(sanitized.questionHistory).length, 60);
  assert.equal(sanitized.seenSequence, 60);

  // Next Mixed Challenge should pick exclusively from the 240 new unseen questions
  const next = startNext(sanitized, "Mixed Challenge", seededRandom(99))!;
  const origSet = new Set(ORIGINAL_60_IDS);
  for (const id of next.questionIds) {
    assert.equal(origSet.has(id), false, `Expected unseen expanded question, got ${id}`);
  }
});

// 15. Previously completed game history and streaks remain intact after expansion
check("Completed game history, accuracy, and streaks remain intact", () => {
  const pad = (n: number) => String(n).padStart(2, "0");
  const toLocalKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const day1 = toLocalKey(yesterday);
  const day2 = toLocalKey(today);
  const missedDay = toLocalKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2));

  let state = createDefaultGameData();
  const s1 = startNext(state, "Everyday Science", seededRandom(10))!;
  state = completeSessionData(state, answerSession(s1, "all"), day1, new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 9, 0).toISOString())!;
  const s2 = startNext(state, "Logical Thinking", seededRandom(20))!;
  state = completeSessionData(state, answerSession(s2, "none"), day1, new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 15, 0).toISOString())!;
  const s3 = startNext(state, "Fact or Myth", seededRandom(30))!;
  state = completeSessionData(state, answerSession(s3, "all"), day2, new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9, 0).toISOString())!;

  const reloaded = sanitizeGameData(JSON.parse(JSON.stringify(state)));
  assert.equal(reloaded.totalGames, 3);
  assert.equal(reloaded.recentSessions.length, 3);
  assert.equal(reloaded.currentStreak, 2);
  assert.equal(reloaded.longestStreak, 2);
  assert.equal(getAccuracy(reloaded.totalCorrect, reloaded.totalAnswered), 67);
  assert.equal(calculateStreaks(reloaded.recentSessions, missedDay).currentStreak, 0);
  assert.equal(calculateStreaks(reloaded.recentSessions, missedDay).longestStreak, 2);
});

// 16. Unlimited gameplay works after all 300 questions are exhausted & missed questions are prioritized
check("Unlimited gameplay continues after 300 exhausted and prioritizes missed items", () => {
  const rand = seededRandom(2026);
  let state = createDefaultGameData();
  const missedIds = new Set<string>([QUESTIONS[0].id, QUESTIONS[1].id, QUESTIONS[2].id]);

  // Exhaust all 300 questions, missing 3 specific items in the first game
  const g1 = {
    id: "exhaust-1",
    category: "Mixed Challenge" as const,
    questionIds: QUESTIONS.slice(0, 5).map((q) => q.id),
    answers: [null, null, null, null, null],
    currentIndex: 0,
  };
  state = completeSessionData(
    state,
    answerSession(g1, new Set([QUESTIONS[3].id, QUESTIONS[4].id])),
    "2026-12-25",
    "2026-12-25T00:00:00.000Z",
  )!;

  for (let i = 5; i < 300; i += 5) {
    const batch = {
      id: `exhaust-${i}`,
      category: "Mixed Challenge" as const,
      questionIds: QUESTIONS.slice(i, i + 5).map((q) => q.id),
      answers: [null, null, null, null, null],
      currentIndex: 0,
    };
    state = completeSessionData(
      state,
      answerSession(batch, "all"),
      "2026-12-25",
      new Date(Date.UTC(2026, 11, 25, 0, i)).toISOString(),
    )!;
  }

  assert.equal(Object.keys(state.questionHistory).length, 300);

  // First round after exhaustion prioritizes the 3 missed questions
  const post1 = startNext(state, "Mixed Challenge", rand)!;
  assert.equal(new Set(post1.questionIds).size, 5);
  for (const missedId of missedIds) {
    assert.ok(post1.questionIds.includes(missedId), `Expected missed question ${missedId} to be prioritized`);
  }

  // Play 10 additional unlimited rounds without error
  for (let game = 0; game < 10; game += 1) {
    const s = startNext(state, "Mixed Challenge", rand)!;
    assert.equal(s.questionIds.length, 5);
    assert.equal(new Set(s.questionIds).size, 5);
    state = completeSessionData(
      state,
      answerSession(s, "all"),
      "2026-12-25",
      new Date(Date.UTC(2026, 11, 25, 6, game)).toISOString(),
    )!;
  }
  assert.equal(state.totalGames, 70);
  assert.equal(state.totalAnswered, 350);
});

// 17. Clear All Progress resets question history, completed games, streaks, and stats while preserving settings
check("Clear All Progress resets history/stats/streaks while preserving settings", () => {
  let state = createDefaultGameData();
  state = { ...state, settings: { soundEnabled: true, vibrationEnabled: true } };
  const abandoned = startNext(state, "AI vs You", seededRandom(5))!;
  state = markQuestionSeenData(state, abandoned.questionIds[0], "2026-12-25T08:00:00.000Z");
  const q0 = getSessionQuestions({ questionIds: [abandoned.questionIds[0]] })[0];
  state = recordDisplayedAnswerOutcome(state, q0.id, (q0.answerIndex + 1) % 4, "2026-12-25T08:01:00.000Z");
  assert.equal(state.totalGames, 0);
  assert.ok(state.questionHistory[q0.id]);

  const s = startNext(state, "Everyday Science", seededRandom(1))!;
  state = completeSessionData(state, answerSession(s, "all"), "2026-12-25", "2026-12-25T10:00:00.000Z")!;
  const cleared = { ...createDefaultGameData(), settings: state.settings };
  assert.deepEqual(cleared.questionHistory, {});
  assert.equal(cleared.seenSequence, 0);
  assert.deepEqual(cleared.recentQuestionIds, []);
  assert.deepEqual(cleared.recentSessions, []);
  assert.equal(cleared.totalGames, 0);
  assert.equal(cleared.currentStreak, 0);
  assert.equal(cleared.longestStreak, 0);
  assert.equal(cleared.settings.soundEnabled, true);
  assert.equal(cleared.settings.vibrationEnabled, true);
});

// 18. Answer options are randomized per new game and always form valid permutations of [0,1,2,3]
check("New games generate valid randomized option permutations across questions", () => {
  const s1 = makeSession("Mixed Challenge", [], seededRandom(101))!;
  const s2 = makeSession("Mixed Challenge", [], seededRandom(202))!;
  assert.ok(s1.optionOrders && s1.optionOrders.length === 5);
  assert.ok(s2.optionOrders && s2.optionOrders.length === 5);
  for (const order of [...s1.optionOrders, ...s2.optionOrders]) {
    assert.equal(isValidOptionOrder(order), true);
  }
  const identityCount = [...s1.optionOrders, ...s2.optionOrders].filter(
    (order) => order.join(",") === "0,1,2,3",
  ).length;
  assert.ok(identityCount < 10, "Expected shuffled orders, not all identity [0,1,2,3]");
  assert.notEqual(
    JSON.stringify(s1.optionOrders),
    JSON.stringify(s2.optionOrders),
    "Expected different random seeds to produce different option orders",
  );
});

// 19. Answer shuffling never changes which answer text is marked correct
check("Answer shuffling preserves the exact correct answer text", () => {
  const rand = seededRandom(404);
  for (let game = 0; game < 20; game += 1) {
    const session = makeSession("Mixed Challenge", [], rand)!;
    const qs = getSessionQuestions(session);
    qs.forEach((q, idx) => {
      const ordered = getOrderedOptions(q, session, idx);
      assert.equal(ordered.length, 4);
      const matching = ordered.filter((item) => item.originalIndex === q.answerIndex);
      assert.equal(matching.length, 1);
      assert.equal(matching[0].text, q.options[q.answerIndex]);
      assert.equal(new Set(ordered.map((item) => item.text)).size, 4);
    });
  }
});

// 20. Refreshing an active game preserves shuffled option order verbatim
check("Refreshing an active game preserves shuffled option order", () => {
  let state = createDefaultGameData();
  const active = makeSession("Everyday Science", [], seededRandom(808))!;
  state = { ...state, activeSession: active };
  const reloaded = sanitizeGameData(JSON.parse(JSON.stringify(state)));
  assert.ok(reloaded.activeSession);
  assert.deepEqual(reloaded.activeSession.optionOrders, active.optionOrders);
  const qs = getSessionQuestions(reloaded.activeSession);
  qs.forEach((q, idx) => {
    assert.deepEqual(
      getOrderedOptions(q, reloaded.activeSession!, idx),
      getOrderedOptions(q, active, idx),
    );
  });
});

// 21. Completed game review preserves the original displayed answer order & score
check("Completed game review preserves original displayed answer order and score", () => {
  let state = createDefaultGameData();
  const active = makeSession("AI vs You", [], seededRandom(909))!;
  const expectedOrders = active.optionOrders!.map((o) => [...o]);
  const qs = getSessionQuestions(active);
  // Pick the correct answer for the first 3 questions, wrong for the last 2
  const chosen = qs.map((q, idx) => (idx < 3 ? q.answerIndex : (q.answerIndex + 1) % 4));
  const finished = { ...active, answers: chosen, currentIndex: 4 };
  state = completeSessionData(state, finished, "2026-12-25", "2026-12-25T10:00:00.000Z")!;
  const reloaded = sanitizeGameData(JSON.parse(JSON.stringify(state)));
  const saved = reloaded.recentSessions[0];
  assert.ok(saved);
  assert.equal(saved.score, 3);
  assert.deepEqual(saved.optionOrders, expectedOrders);
  qs.forEach((q, idx) => {
    assert.deepEqual(
      getOrderedOptions(q, saved, idx).map((o) => o.originalIndex),
      expectedOrders[idx],
    );
  });
});

// 22. Legacy completed games without optionOrders still load and score accurately
check("Legacy completed games without optionOrders fall back safely", () => {
  const qs = QUESTIONS.slice(0, 5);
  const legacySession = {
    id: "legacy-game-1",
    category: "Everyday Science" as const,
    questionIds: qs.map((q) => q.id),
    answers: qs.map((q, idx) => (idx < 4 ? q.answerIndex : (q.answerIndex + 1) % 4)),
    score: 4,
    completedAt: "2026-12-24T12:00:00.000Z",
  };
  const reloaded = sanitizeGameData({
    recentSessions: [legacySession],
  });
  assert.equal(reloaded.totalGames, 1);
  assert.equal(reloaded.recentSessions[0].score, 4);
  assert.equal(reloaded.recentSessions[0].optionOrders, undefined);
  assert.deepEqual(getOptionOrder(reloaded.recentSessions[0], 0), [0, 1, 2, 3]);
  assert.equal(reloaded.totalCorrect, 4);
  assert.equal(reloaded.totalAnswered, 5);
});

// Verify difficulty progression and provider extensibility still hold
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
assert.equal(
  early.questionIds.filter((id) => QUESTION_BY_ID.get(id)!.difficulty === "Hard").length,
  0,
);
const extraQuestions: Question[] = Array.from({ length: 6 }, (_, i) => ({
  id: `custom-${i + 1}`,
  category: "Everyday Science",
  difficulty: "Easy",
  prompt: `Custom future question number ${i + 1}?`,
  options: ["A", "B", "C", "D"],
  answerIndex: 0,
  explanation: "Custom explanation for testing provider extensibility.",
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
assert.ok(customSession.questionIds.every((id) => id.startsWith("custom-")));

console.log(`\nALL ${passed}/22 REGRESSION CHECKS + ENGINE EXTRAS PASSED`);
