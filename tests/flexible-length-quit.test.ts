import assert from "node:assert/strict";
import { QUESTION_BY_ID, QUESTION_CATEGORIES, QUESTIONS, type PlayCategory } from "@/data/questions";
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  parseAndValidateBackup,
  serializeProgressBackup,
} from "@/lib/backup";
import {
  CHALLENGE_LENGTHS,
  CHALLENGE_LENGTH_META,
  completeSessionData,
  createDefaultGameData,
  DEFAULT_CHALLENGE_LENGTH,
  deriveProgressStats,
  getSessionQuestionCount,
  getSessionQuestions,
  isChallengeLength,
  localDateKey,
  makeSession,
  markQuestionSeenData,
  quitSessionData,
  recordDisplayedAnswerOutcome,
  type ActiveSession,
  type CompletedSession,
  type GameData,
} from "@/lib/game";
import { getDifficultyTargets, type QuestionHistory } from "@/lib/question-engine";
import { sanitizeGameData } from "@/lib/storage";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS ${passed}: ${name}`);
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function buildAnswersForScore(session: ActiveSession, targetCorrect: number): number[] {
  const questions = getSessionQuestions(session);
  return questions.map((question, index) =>
    index < targetCorrect ? question.answerIndex : (question.answerIndex + 1) % 4,
  );
}

function dateOffset(daysAgo: number): { iso: string; dateKey: string } {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return { iso: date.toISOString(), dateKey: localDateKey(date) };
}

const ALL_CATEGORIES: PlayCategory[] = ["Mixed Challenge", ...QUESTION_CATEGORIES];

check("Challenge length constants and metadata match specification", () => {
  assert.deepEqual([...CHALLENGE_LENGTHS], [5, 10, 20]);
  assert.equal(DEFAULT_CHALLENGE_LENGTH, 5);
  assert.equal(CHALLENGE_LENGTH_META[5].label, "Quick");
  assert.equal(CHALLENGE_LENGTH_META[10].label, "Standard");
  assert.equal(CHALLENGE_LENGTH_META[20].label, "Deep Think");
  assert.match(CHALLENGE_LENGTH_META[5].estimate, /2–3 min/);
  assert.match(CHALLENGE_LENGTH_META[10].estimate, /4–6 min/);
  assert.match(CHALLENGE_LENGTH_META[20].estimate, /8–12 min/);
  assert.equal(isChallengeLength(5), true);
  assert.equal(isChallengeLength(10), true);
  assert.equal(isChallengeLength(20), true);
  assert.equal(isChallengeLength(3), false);
  assert.equal(isChallengeLength(15), false);
});

check("5, 10, and 20-question sessions work for every category and Mixed Challenge with no duplicates", () => {
  const rand = seededRandom(42);
  for (const category of ALL_CATEGORIES) {
    for (const count of CHALLENGE_LENGTHS) {
      const session = makeSession(category, [], rand, 1_700_000_000_000, { count });
      assert.ok(session, `Expected session for ${category} (${count})`);
      assert.equal(session.questionCount, count);
      assert.equal(session.questionIds.length, count);
      assert.equal(session.answers.length, count);
      assert.ok(session.answers.every((a) => a === null));
      assert.equal(session.optionOrders?.length, count);
      assert.equal(new Set(session.questionIds).size, count, "No intra-game duplicates");

      if (category !== "Mixed Challenge") {
        for (const id of session.questionIds) {
          assert.equal(QUESTION_BY_ID.get(id)?.category, category);
        }
      }
    }
  }
});

check("Difficulty targets sum cleanly and scale with completed games for 5, 10, and 20", () => {
  for (const count of CHALLENGE_LENGTHS) {
    for (const completed of [0, 1, 2, 4, 5, 12]) {
      const targets = getDifficultyTargets(completed, count);
      assert.equal(
        targets.Easy + targets.Medium + targets.Hard,
        count,
        `Targets for completed=${completed}, count=${count} must sum to ${count}`,
      );
    }
  }

  assert.deepEqual(getDifficultyTargets(0, 5), { Easy: 4, Medium: 1, Hard: 0 });
  assert.deepEqual(getDifficultyTargets(2, 5), { Easy: 2, Medium: 2, Hard: 1 });
  assert.deepEqual(getDifficultyTargets(6, 5), { Easy: 1, Medium: 2, Hard: 2 });

  assert.deepEqual(getDifficultyTargets(0, 10), { Easy: 7, Medium: 3, Hard: 0 });
  assert.deepEqual(getDifficultyTargets(2, 10), { Easy: 4, Medium: 4, Hard: 2 });
  assert.deepEqual(getDifficultyTargets(6, 10), { Easy: 3, Medium: 4, Hard: 3 });

  assert.deepEqual(getDifficultyTargets(0, 20), { Easy: 14, Medium: 6, Hard: 0 });
  assert.deepEqual(getDifficultyTargets(2, 20), { Easy: 8, Medium: 8, Hard: 4 });
  assert.deepEqual(getDifficultyTargets(6, 20), { Easy: 6, Medium: 9, Hard: 5 });
});

check("No-repeat and partial exhaustion work for 10 and 20-question games", () => {
  const category = "Fact or Myth" as const; // 45 questions total
  const categoryQuestions = QUESTIONS.filter((q) => q.category === category);
  assert.equal(categoryQuestions.length, 45);

  const rand = seededRandom(99);
  const seenIds = new Set<string>();
  let state = createDefaultGameData();

  // First 20-question game: 20 unseen
  const first = makeSession(category, state.recentQuestionIds, rand, 1000, {
    questionHistory: state.questionHistory,
    recentSessions: state.recentSessions,
    totalCompletedGames: state.totalGames,
    count: 20,
  })!;
  assert.equal(first.questionIds.length, 20);
  first.questionIds.forEach((id) => seenIds.add(id));
  const firstDone = completeSessionData(
    state,
    { ...first, answers: buildAnswersForScore(first, 15) },
    localDateKey(),
    new Date().toISOString(),
  )!;
  state = firstDone;

  // Second 20-question game: 20 more completely unseen (total 40/45 seen)
  const second = makeSession(category, state.recentQuestionIds, rand, 2000, {
    questionHistory: state.questionHistory,
    recentSessions: state.recentSessions,
    totalCompletedGames: state.totalGames,
    count: 20,
  })!;
  assert.equal(second.questionIds.length, 20);
  for (const id of second.questionIds) {
    assert.equal(seenIds.has(id), false, `Expected unseen question ${id} in second 20-Q round`);
    seenIds.add(id);
  }
  const secondDone = completeSessionData(
    state,
    { ...second, answers: buildAnswersForScore(second, 12) },
    localDateKey(),
    new Date().toISOString(),
  )!;
  state = secondDone;

  // Third 10-question game: only 5 unseen remain — ALL 5 must be picked first, no intra-game dupes
  const unseenRemaining = categoryQuestions
    .map((q) => q.id)
    .filter((id) => !seenIds.has(id));
  assert.equal(unseenRemaining.length, 5);

  const third = makeSession(category, state.recentQuestionIds, rand, 3000, {
    questionHistory: state.questionHistory,
    recentSessions: state.recentSessions,
    totalCompletedGames: state.totalGames,
    count: 10,
  })!;
  assert.equal(third.questionIds.length, 10);
  assert.equal(new Set(third.questionIds).size, 10);
  for (const unseenId of unseenRemaining) {
    assert.equal(
      third.questionIds.includes(unseenId),
      true,
      `Partial exhaustion must include remaining unseen question ${unseenId}`,
    );
  }
});

check("Refresh persistence preserves active 5, 10, and 20-question sessions without regenerating", () => {
  const rand = seededRandom(7);
  for (const count of CHALLENGE_LENGTHS) {
    const base = createDefaultGameData();
    const session = makeSession("Logical Thinking", [], rand, 5000 + count, { count })!;
    const answeredCount = Math.min(2, count - 1);
    const partialAnswers = [...session.answers];
    for (let i = 0; i < answeredCount; i += 1) {
      partialAnswers[i] = 1;
    }
    const active: GameData = {
      ...base,
      activeSession: {
        ...session,
        answers: partialAnswers,
        currentIndex: answeredCount,
      },
    };
    const serialized = JSON.parse(JSON.stringify(active)) as unknown;
    const restored = sanitizeGameData(serialized);

    assert.ok(restored.activeSession, `Active session of length ${count} must persist`);
    assert.equal(restored.activeSession.id, session.id);
    assert.equal(restored.activeSession.questionCount, count);
    assert.equal(restored.activeSession.currentIndex, answeredCount);
    assert.deepEqual(restored.activeSession.questionIds, session.questionIds);
    assert.deepEqual(restored.activeSession.answers, partialAnswers);
    assert.deepEqual(restored.activeSession.optionOrders, session.optionOrders);
  }
});

check("Intentional quit clears active session, preserves seen history, and never updates stats or streak", () => {
  const rand = seededRandom(123);
  const yesterday = dateOffset(1);
  let state = createDefaultGameData();

  // Complete one 5-question game yesterday so we have non-zero baseline stats & streak
  const prior = makeSession("Everyday Science", [], rand, 1000, { count: 5 })!;
  state = completeSessionData(
    state,
    { ...prior, answers: buildAnswersForScore(prior, 4) },
    yesterday.dateKey,
    yesterday.iso,
  )!;
  const statsBefore = deriveProgressStats(state.recentSessions);

  // Start a 10-question game today, view 3 questions, answer 2 of them
  const active = makeSession("AI vs You", state.recentQuestionIds, rand, 2000, {
    questionHistory: state.questionHistory,
    recentSessions: state.recentSessions,
    totalCompletedGames: state.totalGames,
    count: 10,
  })!;
  state = { ...state, activeSession: active };
  state = markQuestionSeenData(state, active.questionIds[0]);
  state = recordDisplayedAnswerOutcome(state, active.questionIds[0], 0);
  state = markQuestionSeenData(state, active.questionIds[1]);
  state = recordDisplayedAnswerOutcome(state, active.questionIds[1], 1);
  state = markQuestionSeenData(state, active.questionIds[2]);
  const seenBeforeQuit = [active.questionIds[0], active.questionIds[1], active.questionIds[2]];

  const afterQuit = quitSessionData(state);
  assert.equal(afterQuit.activeSession, null);
  assert.equal(afterQuit.totalGames, state.totalGames);
  assert.equal(afterQuit.totalAnswered, state.totalAnswered);
  assert.equal(afterQuit.totalCorrect, state.totalCorrect);
  assert.equal(afterQuit.bestScore, state.bestScore);
  assert.equal(afterQuit.bestScoreTotal, state.bestScoreTotal);
  assert.equal(afterQuit.currentStreak, state.currentStreak);
  assert.equal(afterQuit.longestStreak, state.longestStreak);
  assert.deepEqual(afterQuit.recentSessions, state.recentSessions);
  assert.deepEqual(afterQuit.categoryProgress, state.categoryProgress);

  const statsAfter = deriveProgressStats(afterQuit.recentSessions);
  assert.deepEqual(statsAfter, statsBefore);

  // Seen questions must remain recorded and avoided by the next session in that category
  for (const id of seenBeforeQuit) {
    assert.ok(afterQuit.questionHistory[id], `Question ${id} must stay in history after quit`);
    assert.ok(afterQuit.questionHistory[id].seenCount >= 1);
  }
  const next = makeSession("AI vs You", afterQuit.recentQuestionIds, rand, 3000, {
    questionHistory: afterQuit.questionHistory,
    recentSessions: afterQuit.recentSessions,
    totalCompletedGames: afterQuit.totalGames,
    count: 10,
  })!;
  for (const id of seenBeforeQuit) {
    assert.equal(
      next.questionIds.includes(id),
      false,
      `Quit question ${id} must not be immediately repeated`,
    );
  }
});

check("Mixed-length stats compute weighted accuracy and best score ratio with longer-round tie-break", () => {
  const rand = seededRandom(55);
  const d0 = dateOffset(0);
  const d1 = dateOffset(1);
  const d2 = dateOffset(2);

  let state = createDefaultGameData();
  const s5 = makeSession("Everyday Science", [], rand, 100, { count: 5 })!;
  state = completeSessionData(
    state,
    { ...s5, answers: buildAnswersForScore(s5, 4) }, // 4/5 = 80%
    d2.dateKey,
    d2.iso,
  )!;

  const s10 = makeSession("Logical Thinking", state.recentQuestionIds, rand, 200, {
    questionHistory: state.questionHistory,
    count: 10,
  })!;
  state = completeSessionData(
    state,
    { ...s10, answers: buildAnswersForScore(s10, 8) }, // 8/10 = 80% (tie-break picks 8/10)
    d1.dateKey,
    d1.iso,
  )!;

  const s20 = makeSession("Real-World Thinking", state.recentQuestionIds, rand, 300, {
    questionHistory: state.questionHistory,
    count: 20,
  })!;
  state = completeSessionData(
    state,
    { ...s20, answers: buildAnswersForScore(s20, 10) }, // 10/20 = 50%
    d0.dateKey,
    d0.iso,
  )!;

  assert.equal(state.totalGames, 3);
  assert.equal(state.totalAnswered, 35);
  assert.equal(state.totalCorrect, 22);
  assert.equal(deriveProgressStats(state.recentSessions).accuracy, Math.round((22 / 35) * 100));
  assert.equal(state.bestScore, 8);
  assert.equal(state.bestScoreTotal, 10);

  // Higher percentage on a shorter round (5/5 = 100%) beats 8/10 (80%)
  const s5Perfect = makeSession("Fact or Myth", state.recentQuestionIds, rand, 400, {
    questionHistory: state.questionHistory,
    count: 5,
  })!;
  state = completeSessionData(
    state,
    { ...s5Perfect, answers: buildAnswersForScore(s5Perfect, 5) },
    d0.dateKey,
    new Date(Date.now() + 1000).toISOString(),
  )!;
  assert.equal(state.bestScore, 5);
  assert.equal(state.bestScoreTotal, 5);
  assert.equal(state.totalAnswered, 40);
  assert.equal(state.totalCorrect, 27);
});

check("Legacy 5-question saved records without questionCount or optionOrders remain valid", () => {
  const rand = seededRandom(11);
  const legacySession = makeSession("Everyday Science", [], rand, 900, { count: 5 })!;
  const legacyCompleted: CompletedSession = {
    id: "legacy-round-1",
    category: "Everyday Science",
    questionIds: legacySession.questionIds,
    answers: buildAnswersForScore(legacySession, 4),
    score: 4,
    completedAt: dateOffset(0).iso,
    completedDate: dateOffset(0).dateKey,
  };
  assert.equal(getSessionQuestionCount(legacyCompleted), 5);

  const sanitized = sanitizeGameData({
    recentSessions: [legacyCompleted],
    activeSession: null,
    questionHistory: {},
    settings: { soundEnabled: true, vibrationEnabled: false },
  });
  assert.equal(sanitized.recentSessions.length, 1);
  assert.equal(sanitized.recentSessions[0].questionCount, 5);
  assert.equal(sanitized.totalGames, 1);
  assert.equal(sanitized.totalAnswered, 5);
  assert.equal(sanitized.totalCorrect, 4);
  assert.equal(sanitized.bestScore, 4);
  assert.equal(sanitized.bestScoreTotal, 5);
  assert.equal(sanitized.currentStreak, 1);
});

check("Invalid session lengths (3, 7, 15, 25) are rejected by sanitizeGameData", () => {
  for (const badLength of [3, 7, 15, 25]) {
    const questionIds = QUESTIONS.slice(0, badLength).map((q) => q.id);
    const sanitized = sanitizeGameData({
      activeSession: {
        id: `bad-${badLength}`,
        category: "Mixed Challenge",
        questionCount: badLength,
        questionIds,
        answers: Array(badLength).fill(null),
        currentIndex: 0,
      },
      recentSessions: [
        {
          id: `bad-completed-${badLength}`,
          category: "Mixed Challenge",
          questionCount: badLength,
          questionIds,
          answers: Array(badLength).fill(0),
          score: 0,
          completedAt: dateOffset(0).iso,
        },
      ],
    });
    assert.equal(sanitized.activeSession, null, `Bad active length ${badLength} must be rejected`);
    assert.equal(
      sanitized.recentSessions.length,
      0,
      `Bad completed length ${badLength} must be rejected`,
    );
  }
});

check("v1 backup export/import preserves mixed 5/10/20 history, active 20-Q session, and legacy v1 backups", () => {
  const rand = seededRandom(777);
  let state = createDefaultGameData();
  const s5 = makeSession("Everyday Science", [], rand, 10, { count: 5 })!;
  state = completeSessionData(state, { ...s5, answers: buildAnswersForScore(s5, 5) }, dateOffset(1).dateKey, dateOffset(1).iso)!;
  const s10 = makeSession("Logical Thinking", state.recentQuestionIds, rand, 20, { count: 10 })!;
  state = completeSessionData(state, { ...s10, answers: buildAnswersForScore(s10, 7) }, dateOffset(0).dateKey, dateOffset(0).iso)!;
  const active20 = makeSession("Mixed Challenge", state.recentQuestionIds, rand, 30, { count: 20 })!;
  state = {
    ...state,
    activeSession: {
      ...active20,
      answers: active20.answers.map((a, idx) => (idx < 3 ? 0 : a)),
      currentIndex: 3,
    },
  };

  const json = serializeProgressBackup(state);
  const raw = JSON.parse(json) as { format: string; version: number };
  assert.equal(raw.format, BACKUP_FORMAT);
  assert.equal(raw.version, BACKUP_VERSION);

  const imported = parseAndValidateBackup(json);
  assert.equal(imported.ok, true);
  if (!imported.ok) return;
  assert.equal(imported.data.recentSessions.length, 2);
  assert.equal(imported.data.totalAnswered, 15);
  assert.equal(imported.data.totalCorrect, 12);
  assert.equal(imported.data.activeSession?.questionCount, 20);
  assert.equal(imported.data.activeSession?.currentIndex, 3);
  assert.deepEqual(imported.data.activeSession?.optionOrders, active20.optionOrders);
  assert.deepEqual(imported.data.activeSession?.questionIds, active20.questionIds);

  // Legacy v1 backup without questionCount / optionOrders / bestScoreTotal
  const legacyHistory: QuestionHistory = {};
  const legacyBackup = JSON.stringify({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: dateOffset(0).iso,
    data: {
      recentSessions: [
        {
          id: "legacy-v1-game",
          category: "Everyday Science",
          questionIds: s5.questionIds,
          answers: buildAnswersForScore(s5, 3),
          score: 3,
          completedAt: dateOffset(0).iso,
        },
      ],
      questionHistory: legacyHistory,
      activeSession: null,
      settings: { soundEnabled: false, vibrationEnabled: true },
    },
  });
  const importedLegacy = parseAndValidateBackup(legacyBackup);
  assert.equal(importedLegacy.ok, true);
  if (!importedLegacy.ok) return;
  assert.equal(importedLegacy.data.totalGames, 1);
  assert.equal(importedLegacy.data.totalAnswered, 5);
  assert.equal(importedLegacy.data.totalCorrect, 3);
  assert.equal(importedLegacy.data.bestScore, 3);
  assert.equal(importedLegacy.data.bestScoreTotal, 5);
  assert.equal(importedLegacy.data.recentSessions[0].questionCount, 5);
});

console.log(`\nALL ${passed} flexible-length & quit checks passed.`);
