import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  completeSessionData,
  createDefaultGameData,
  deriveProgressStats,
  getChallengeLengthLabel,
  getRecentCompletedSessions,
  getSessionQuestionCount,
  getSessionQuestions,
  HOME_RECENT_ACTIVITY_LIMIT,
  localDateKey,
  makeSession,
  markQuestionSeenData,
  quitSessionData,
  recordDisplayedAnswerOutcome,
  type ActiveSession,
  type CompletedSession,
  type GameData,
} from "@/lib/game";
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

function answersForScore(session: ActiveSession, targetCorrect: number): number[] {
  return getSessionQuestions(session).map((question, index) =>
    index < targetCorrect ? question.answerIndex : (question.answerIndex + 1) % 4,
  );
}

function completedAtMinutesAgo(minutesAgo: number): { iso: string; dateKey: string } {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() - minutesAgo);
  return { iso: d.toISOString(), dateKey: localDateKey(d) };
}

check("Home screen Recent Activity limit is 5 and slices newest first without deleting older games", () => {
  assert.equal(HOME_RECENT_ACTIVITY_LIMIT, 5);
  const rand = seededRandom(101);
  let state = createDefaultGameData();
  const lengths = [5, 10, 20, 5, 10, 20, 5, 10] as const;
  const createdIds: string[] = [];

  // Create 8 completed games with intentionally scrambled insertion order
  const offsets = [80, 10, 60, 30, 50, 20, 70, 40];
  for (let i = 0; i < offsets.length; i += 1) {
    const count = lengths[i];
    const session = makeSession("Mixed Challenge", state.recentQuestionIds, rand, 1000 + i, {
      questionHistory: state.questionHistory,
      recentSessions: state.recentSessions,
      totalCompletedGames: state.totalGames,
      count,
    })!;
    createdIds.push(session.id);
    const { iso, dateKey } = completedAtMinutesAgo(offsets[i]);
    state = completeSessionData(
      state,
      { ...session, answers: answersForScore(session, Math.min(3, count)) },
      dateKey,
      iso,
    )!;
  }

  // Underlying storage retains all 8 games
  assert.equal(state.recentSessions.length, 8);
  assert.equal(state.totalGames, 8);

  // Home display returns exactly 5 newest games in descending chronological order
  const homeList = getRecentCompletedSessions(state.recentSessions, HOME_RECENT_ACTIVITY_LIMIT);
  assert.equal(homeList.length, 5);
  for (let i = 1; i < homeList.length; i += 1) {
    assert.ok(
      Date.parse(homeList[i - 1].completedAt) >= Date.parse(homeList[i].completedAt),
      "Home recent activity must be strictly newest first",
    );
  }
  // Newest offset was 10 min ago (index 1), oldest in top 5 is 50 min ago (index 4)
  assert.equal(homeList[0].id, createdIds[1]);
  assert.equal(homeList[1].id, createdIds[5]);
  assert.equal(homeList[2].id, createdIds[3]);
  assert.equal(homeList[3].id, createdIds[7]);
  assert.equal(homeList[4].id, createdIds[4]);

  // Full history on Progress contains all 8 games, newest first
  const fullHistory = getRecentCompletedSessions(state.recentSessions);
  assert.equal(fullHistory.length, 8);
  assert.equal(fullHistory[7].id, createdIds[0]); // 80 min ago is last
  for (let i = 1; i < fullHistory.length; i += 1) {
    assert.ok(Date.parse(fullHistory[i - 1].completedAt) >= Date.parse(fullHistory[i].completedAt));
  }
});

check("Separate legitimate games completed in the same minute remain distinct by unique session ID", () => {
  const rand = seededRandom(202);
  let state = createDefaultGameData();
  const base = new Date();
  base.setSeconds(5, 0);
  const ts1 = new Date(base.getTime()).toISOString();
  const ts2 = new Date(base.getTime() + 25_000).toISOString(); // Same minute, 25 seconds later
  const ts3 = ts2; // Exact same millisecond, distinct unique ID
  const dateKey = localDateKey(base);

  const s1 = makeSession("Everyday Science", [], rand, 1, { count: 5 })!;
  const s2 = makeSession("Everyday Science", s1.questionIds, rand, 2, { count: 5 })!;
  const s3 = makeSession("Everyday Science", [...s1.questionIds, ...s2.questionIds], rand, 3, {
    count: 5,
  })!;
  assert.notEqual(s1.id, s2.id);
  assert.notEqual(s2.id, s3.id);

  // Even with identical category, score (4/5), and same minute, all 3 must stay separate
  state = completeSessionData(state, { ...s1, answers: answersForScore(s1, 4) }, dateKey, ts1)!;
  state = completeSessionData(state, { ...s2, answers: answersForScore(s2, 4) }, dateKey, ts2)!;
  state = completeSessionData(state, { ...s3, answers: answersForScore(s3, 4) }, dateKey, ts3)!;

  assert.equal(state.recentSessions.length, 3);
  assert.equal(state.totalGames, 3);
  assert.equal(state.totalAnswered, 15);
  assert.equal(state.totalCorrect, 12);
  assert.equal(new Set(state.recentSessions.map((s) => s.id)).size, 3);

  // Re-submitting the exact same session ID must NOT duplicate or overwrite
  const dup = completeSessionData(state, { ...s2, answers: answersForScore(s2, 0) }, dateKey, ts2)!;
  assert.equal(dup.recentSessions.length, 3);
  assert.equal(dup.recentSessions.find((s) => s.id === s2.id)?.score, 4);
});

check("Variable challenge lengths map to Quick, Standard, Deep Think and preserve legacy 5-question games", () => {
  assert.equal(getChallengeLengthLabel(5), "Quick");
  assert.equal(getChallengeLengthLabel(10), "Standard");
  assert.equal(getChallengeLengthLabel(20), "Deep Think");

  const rand = seededRandom(303);
  const s5 = makeSession("Everyday Science", [], rand, 10, { count: 5 })!;
  const s10 = makeSession("Logical Thinking", [], rand, 20, { count: 10 })!;
  const s20 = makeSession("Real-World Thinking", [], rand, 30, { count: 20 })!;

  const legacy5: CompletedSession = {
    id: "legacy-home-5",
    category: "Everyday Science",
    questionIds: s5.questionIds,
    answers: answersForScore(s5, 5),
    score: 5,
    completedAt: completedAtMinutesAgo(30).iso,
  };
  const standard10: CompletedSession = {
    id: "standard-10",
    category: "Logical Thinking",
    questionCount: 10,
    questionIds: s10.questionIds,
    answers: answersForScore(s10, 7),
    score: 7,
    completedAt: completedAtMinutesAgo(20).iso,
  };
  const deep20: CompletedSession = {
    id: "deep-20",
    category: "Real-World Thinking",
    questionCount: 20,
    questionIds: s20.questionIds,
    answers: answersForScore(s20, 15),
    score: 15,
    completedAt: completedAtMinutesAgo(10).iso,
  };

  const sanitized = sanitizeGameData({
    recentSessions: [legacy5, standard10, deep20],
    activeSession: null,
  });
  const ordered = getRecentCompletedSessions(sanitized.recentSessions);
  assert.equal(ordered.length, 3);
  assert.equal(getSessionQuestionCount(ordered[0]), 20);
  assert.equal(getChallengeLengthLabel(getSessionQuestionCount(ordered[0])), "Deep Think");
  assert.equal(getSessionQuestionCount(ordered[1]), 10);
  assert.equal(getChallengeLengthLabel(getSessionQuestionCount(ordered[1])), "Standard");
  assert.equal(getSessionQuestionCount(ordered[2]), 5);
  assert.equal(getChallengeLengthLabel(getSessionQuestionCount(ordered[2])), "Quick");
});

check("Quitting an ongoing challenge from Home preserves seen history, leaves completed history/stats/streak unchanged, and never lists abandoned games", () => {
  const rand = seededRandom(404);
  let state = createDefaultGameData();

  // Seed 1 completed game so baseline stats and streak are non-zero
  const done = makeSession("Fact or Myth", [], rand, 1, { count: 5 })!;
  const { iso, dateKey } = completedAtMinutesAgo(5);
  state = completeSessionData(state, { ...done, answers: answersForScore(done, 4) }, dateKey, iso)!;
  const baselineStats = deriveProgressStats(state.recentSessions);

  // Start an ongoing 10-question game and simulate seeing Q1-Q3 and answering Q1-Q2
  const active = makeSession("Logical Thinking", state.recentQuestionIds, rand, 2, {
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
  state = {
    ...state,
    activeSession: {
      ...state.activeSession!,
      answers: state.activeSession!.answers.map((a, i) => (i < 2 ? i : a)),
      currentIndex: 2,
    },
  };

  // Active session must NOT appear in completed history
  assert.equal(getRecentCompletedSessions(state.recentSessions).length, 1);
  assert.equal(
    getRecentCompletedSessions(state.recentSessions).some((s) => s.id === active.id),
    false,
  );

  // Browser refresh preserves the ongoing challenge exactly
  const afterRefresh = sanitizeGameData(JSON.parse(JSON.stringify(state)) as unknown);
  assert.ok(afterRefresh.activeSession);
  assert.equal(afterRefresh.activeSession.id, active.id);
  assert.equal(afterRefresh.activeSession.category, "Logical Thinking");
  assert.equal(afterRefresh.activeSession.questionCount, 10);
  assert.equal(afterRefresh.activeSession.currentIndex, 2);
  assert.deepEqual(afterRefresh.activeSession.questionIds, active.questionIds);

  // Quit from Home
  const afterQuit: GameData = quitSessionData(afterRefresh);
  assert.equal(afterQuit.activeSession, null);
  assert.equal(afterQuit.totalGames, 1);
  assert.equal(afterQuit.recentSessions.length, 1);
  assert.equal(
    afterQuit.recentSessions.some((s) => s.id === active.id),
    false,
    "Quit challenge must never appear in completed history",
  );
  assert.deepEqual(deriveProgressStats(afterQuit.recentSessions), baselineStats);

  // Seen questions from the quit challenge remain recorded
  for (const id of active.questionIds.slice(0, 3)) {
    assert.ok(afterQuit.questionHistory[id]);
    assert.ok(afterQuit.questionHistory[id].seenCount >= 1);
  }

  // User can immediately start a new challenge after quitting
  const next = makeSession("Logical Thinking", afterQuit.recentQuestionIds, rand, 3, {
    questionHistory: afterQuit.questionHistory,
    recentSessions: afterQuit.recentSessions,
    totalCompletedGames: afterQuit.totalGames,
    count: 5,
  })!;
  assert.ok(next);
  for (const id of active.questionIds.slice(0, 3)) {
    assert.equal(next.questionIds.includes(id), false, "New round avoids questions seen before quitting");
  }
});

check("Home and Progress screen source contracts include required labels and controls", () => {
  const homeSource = fs.readFileSync(path.resolve("src/screens/PlayHomeScreen.tsx"), "utf8");
  const progressSource = fs.readFileSync(path.resolve("src/screens/ProgressScreen.tsx"), "utf8");
  const historySource = fs.readFileSync(
    path.resolve("src/components/CompletedHistoryList.tsx"),
    "utf8",
  );

  assert.match(homeSource, /Choose your challenge\. Gain a fresh perspective\./);
  assert.match(homeSource, /Your ongoing challenge/);
  assert.match(homeSource, /Continue Challenge/);
  assert.match(homeSource, /Quit Challenge/);
  assert.match(homeSource, /QuitChallengeDialog/);
  assert.match(homeSource, /HOME_RECENT_ACTIVITY_LIMIT/);
  assert.match(homeSource, /View All History/);
  assert.match(progressSource, /Completed history/);
  assert.match(progressSource, /CompletedHistoryList/);
  assert.match(historySource, /getChallengeLengthLabel/);
  assert.match(historySource, /getSessionQuestionCount/);
});

console.log(`\nALL ${passed} home & history usability checks passed.`);
