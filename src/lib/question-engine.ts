import type { Difficulty, PlayCategory, Question } from "@/data/questions";

export type QuestionHistoryEntry = {
  seenCount: number;
  lastSeenAt: string;
  lastSeenOrder: number;
  lastCorrect: boolean | null;
  correctCount: number;
  incorrectCount: number;
};

export type QuestionHistory = Record<string, QuestionHistoryEntry>;

export type SelectionResult = {
  questionIds: string[];
  exhausted: boolean;
  cycleReset: boolean;
};

export type SelectionOptions = {
  category: PlayCategory;
  questions: readonly Question[];
  history: QuestionHistory;
  recentQuestionIds?: readonly string[];
  lastSessionQuestionIds?: readonly string[];
  totalCompletedGames?: number;
  count?: number;
  random?: () => number;
};

const DIFFICULTY_RANK: Record<Difficulty, number> = {
  Easy: 0,
  Medium: 1,
  Hard: 2,
};

export function createEmptyQuestionHistory(): QuestionHistory {
  return {};
}

export function getNextSeenOrder(history: QuestionHistory, currentSequence = 0): number {
  let maxOrder = currentSequence;
  for (const entry of Object.values(history)) {
    if (entry.lastSeenOrder > maxOrder) maxOrder = entry.lastSeenOrder;
  }
  return maxOrder + 1;
}

export function recordQuestionSeen(
  history: QuestionHistory,
  questionId: string,
  seenAt: string = new Date().toISOString(),
  order?: number,
): QuestionHistory {
  const previous = history[questionId];
  const nextOrder = order ?? getNextSeenOrder(history);
  return {
    ...history,
    [questionId]: {
      seenCount: (previous?.seenCount ?? 0) + 1,
      lastSeenAt: seenAt,
      lastSeenOrder: Math.max(previous?.lastSeenOrder ?? 0, nextOrder),
      lastCorrect: previous?.lastCorrect ?? null,
      correctCount: previous?.correctCount ?? 0,
      incorrectCount: previous?.incorrectCount ?? 0,
    },
  };
}

export function recordQuestionOutcome(
  history: QuestionHistory,
  questionId: string,
  isCorrect: boolean,
  answeredAt: string = new Date().toISOString(),
  order?: number,
  incrementSeen = false,
): QuestionHistory {
  const previous = history[questionId];
  const nextOrder = order ?? getNextSeenOrder(history);
  const seenCount = previous
    ? incrementSeen
      ? previous.seenCount + 1
      : Math.max(1, previous.seenCount)
    : 1;
  return {
    ...history,
    [questionId]: {
      seenCount,
      lastSeenAt: answeredAt,
      lastSeenOrder: Math.max(previous?.lastSeenOrder ?? 0, nextOrder),
      lastCorrect: isCorrect,
      correctCount: (previous?.correctCount ?? 0) + (isCorrect ? 1 : 0),
      incorrectCount: (previous?.incorrectCount ?? 0) + (isCorrect ? 0 : 1),
    },
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const target = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    [copy[i], copy[target]] = [copy[target], copy[i]];
  }
  return copy;
}

/**
 * Target difficulty counts for a round based on completed games played so far.
 * Starts easier and gradually introduces more Medium and Hard questions while
 * keeping rounds approachable.
 */
export function getDifficultyTargets(
  totalCompletedGames: number,
  count: number,
): Record<Difficulty, number> {
  if (count === 5) {
    if (totalCompletedGames < 2) return { Easy: 4, Medium: 1, Hard: 0 };
    if (totalCompletedGames < 5) return { Easy: 2, Medium: 2, Hard: 1 };
    return { Easy: 1, Medium: 2, Hard: 2 };
  }
  if (count === 10) {
    if (totalCompletedGames < 2) return { Easy: 7, Medium: 3, Hard: 0 };
    if (totalCompletedGames < 5) return { Easy: 4, Medium: 4, Hard: 2 };
    return { Easy: 3, Medium: 4, Hard: 3 };
  }
  if (count === 20) {
    if (totalCompletedGames < 2) return { Easy: 14, Medium: 6, Hard: 0 };
    if (totalCompletedGames < 5) return { Easy: 8, Medium: 8, Hard: 4 };
    return { Easy: 6, Medium: 9, Hard: 5 };
  }
  const easyRatio = totalCompletedGames < 2 ? 0.7 : totalCompletedGames < 5 ? 0.4 : 0.3;
  const hardRatio = totalCompletedGames < 2 ? 0 : totalCompletedGames < 5 ? 0.2 : 0.25;
  const easy = Math.max(1, Math.round(count * easyRatio));
  const hard = Math.min(Math.max(0, count - easy), Math.round(count * hardRatio));
  return { Easy: easy, Medium: Math.max(0, count - easy - hard), Hard: hard };
}

function pickWithDifficultyAndCategoryBalance(
  candidates: readonly Question[],
  needed: number,
  totalCompletedGames: number,
  category: PlayCategory,
  alreadyPicked: readonly Question[],
  random: () => number,
): Question[] {
  if (needed <= 0 || candidates.length === 0) return [];
  const shuffled = shuffle(candidates, random);
  const byDifficulty: Record<Difficulty, Question[]> = {
    Easy: shuffled.filter((q) => q.difficulty === "Easy"),
    Medium: shuffled.filter((q) => q.difficulty === "Medium"),
    Hard: shuffled.filter((q) => q.difficulty === "Hard"),
  };

  const targets = getDifficultyTargets(totalCompletedGames, needed + alreadyPicked.length);
  for (const q of alreadyPicked) {
    targets[q.difficulty] = Math.max(0, targets[q.difficulty] - 1);
  }

  const picked: Question[] = [];
  const pickedIds = new Set(alreadyPicked.map((q) => q.id));
  const categoryCounts = new Map<string, number>();
  for (const q of alreadyPicked) {
    categoryCounts.set(q.category, (categoryCounts.get(q.category) ?? 0) + 1);
  }

  const takeFromBucket = (bucket: Question[]): Question | undefined => {
    const available = bucket.filter((q) => !pickedIds.has(q.id));
    if (available.length === 0) return undefined;
    if (category === "Mixed Challenge") {
      // Softly spread categories across a Mixed Challenge round.
      available.sort(
        (a, b) => (categoryCounts.get(a.category) ?? 0) - (categoryCounts.get(b.category) ?? 0),
      );
    }
    const chosen = available[0];
    const index = bucket.indexOf(chosen);
    if (index >= 0) bucket.splice(index, 1);
    return chosen;
  };

  const order: Difficulty[] = ["Easy", "Medium", "Hard"];
  for (const diff of order) {
    while (targets[diff] > 0 && picked.length < needed) {
      const next = takeFromBucket(byDifficulty[diff]);
      if (!next) break;
      picked.push(next);
      pickedIds.add(next.id);
      categoryCounts.set(next.category, (categoryCounts.get(next.category) ?? 0) + 1);
      targets[diff] -= 1;
    }
  }

  // Fill any remaining slots if a difficulty bucket ran dry, easiest first.
  for (const diff of order) {
    while (picked.length < needed) {
      const next = takeFromBucket(byDifficulty[diff]);
      if (!next) break;
      picked.push(next);
      pickedIds.add(next.id);
      categoryCounts.set(next.category, (categoryCounts.get(next.category) ?? 0) + 1);
    }
  }

  return picked;
}

function compareLeastRecentlySeen(
  a: Question,
  b: Question,
  history: QuestionHistory,
  tieBreaker: Map<string, number>,
): number {
  const entryA = history[a.id];
  const entryB = history[b.id];
  const orderA = entryA?.lastSeenOrder ?? 0;
  const orderB = entryB?.lastSeenOrder ?? 0;
  if (orderA !== orderB) return orderA - orderB;

  const timeA = entryA ? Date.parse(entryA.lastSeenAt) || 0 : 0;
  const timeB = entryB ? Date.parse(entryB.lastSeenAt) || 0 : 0;
  if (timeA !== timeB) return timeA - timeB;

  return (tieBreaker.get(a.id) ?? 0) - (tieBreaker.get(b.id) ?? 0);
}

/**
 * Selects a non-repeating set of questions for a session:
 * 1. Never repeats a question within a single game.
 * 2. Prioritizes never-seen questions until the selected category pool is exhausted.
 * 3. When exhausted, prioritizes previously answered incorrect questions first,
 *    then least-recently-seen questions, avoiding the immediately preceding game
 *    when alternatives exist.
 * 4. Applies gentle difficulty progression and orders the round easiest → hardest.
 */
export function selectSessionQuestions({
  category,
  questions,
  history,
  recentQuestionIds = [],
  lastSessionQuestionIds = [],
  totalCompletedGames = 0,
  count = 5,
  random = Math.random,
}: SelectionOptions): SelectionResult {
  const eligible =
    category === "Mixed Challenge"
      ? [...questions]
      : questions.filter((question) => question.category === category);

  if (eligible.length < count) {
    return { questionIds: [], exhausted: false, cycleReset: false };
  }

  const seenFallback = new Set(recentQuestionIds);
  const lastSessionSet = new Set(lastSessionQuestionIds);

  const isSeen = (question: Question): boolean => {
    const entry = history[question.id];
    return (entry?.seenCount ?? 0) > 0 || seenFallback.has(question.id);
  };

  const unseen = eligible.filter((question) => !isSeen(question));
  const seen = eligible.filter((question) => isSeen(question));

  const picked: Question[] = [];
  const pickedIds = new Set<string>();

  // Step 1: Always take unseen questions first before repeating anything.
  if (unseen.length > 0) {
    const fromUnseen = pickWithDifficultyAndCategoryBalance(
      unseen,
      Math.min(count, unseen.length),
      totalCompletedGames,
      category,
      picked,
      random,
    );
    for (const q of fromUnseen) {
      if (!pickedIds.has(q.id)) {
        picked.push(q);
        pickedIds.add(q.id);
      }
    }
  }

  const exhausted = unseen.length === 0;
  const cycleReset = unseen.length < count;

  // Step 2: If the unseen pool could not fill the round, recycle intelligently:
  //   a) Previously answered incorrect questions (avoiding immediate back-to-back repeats first)
  //   b) Remaining seen questions, least recently seen first (again avoiding last session when possible)
  if (picked.length < count) {
    const tieBreaker = new Map<string, number>();
    for (const q of shuffle(seen, random)) {
      tieBreaker.set(q.id, tieBreaker.size);
    }

    const remainingSeen = seen.filter((q) => !pickedIds.has(q.id));
    const incorrectAll = remainingSeen
      .filter((q) => history[q.id]?.lastCorrect === false)
      .sort((a, b) => compareLeastRecentlySeen(a, b, history, tieBreaker));
    const otherAll = remainingSeen
      .filter((q) => history[q.id]?.lastCorrect !== false)
      .sort((a, b) => compareLeastRecentlySeen(a, b, history, tieBreaker));

    // Order tiers: incorrect (not in last game) -> incorrect (in last game) -> other (not in last game) -> other (in last game)
    const tiers = [
      incorrectAll.filter((q) => !lastSessionSet.has(q.id)),
      incorrectAll.filter((q) => lastSessionSet.has(q.id)),
      otherAll.filter((q) => !lastSessionSet.has(q.id)),
      otherAll.filter((q) => lastSessionSet.has(q.id)),
    ];

    for (const tier of tiers) {
      if (picked.length >= count) break;
      for (const q of tier) {
        if (picked.length >= count) break;
        if (!pickedIds.has(q.id)) {
          picked.push(q);
          pickedIds.add(q.id);
        }
      }
    }
  }

  // Step 3: Order the round gently from Easy → Medium → Hard.
  picked.sort((a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]);

  return {
    questionIds: picked.map((q) => q.id),
    exhausted,
    cycleReset,
  };
}
