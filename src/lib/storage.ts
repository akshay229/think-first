import { localQuestionProvider, type QuestionProvider } from "@/data/question-provider";
import { type PlayCategory } from "@/data/questions";
import {
  calculateScore,
  createDefaultGameData,
  deriveProgressStats,
  getSessionQuestions,
  isChallengeLength,
  isPlayCategory,
  isValidDateKey,
  isValidOptionOrders,
  sortSessionsDescending,
  type ActiveSession,
  type ChallengeLength,
  type CompletedSession,
  type GameData,
  type OptionOrder,
} from "@/lib/game";
import {
  getNextSeenOrder,
  recordQuestionOutcome,
  recordQuestionSeen,
  type QuestionHistory,
  type QuestionHistoryEntry,
} from "@/lib/question-engine";

const STORAGE_KEY = "think-first.progress.v1";

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : null;
}

function nonNegativeInt(value: unknown, fallback = 0): number {
  return Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : fallback;
}

function validAnswers(
  value: unknown,
  allowIncomplete: true,
  expectedLength: number,
): (number | null)[] | null;
function validAnswers(
  value: unknown,
  allowIncomplete: false,
  expectedLength: number,
): number[] | null;
function validAnswers(
  value: unknown,
  allowIncomplete: boolean,
  expectedLength: number,
): (number | null)[] | null {
  if (!Array.isArray(value) || value.length !== expectedLength) return null;
  const isAnswer = (answer: unknown): answer is number =>
    Number.isInteger(answer) && Number(answer) >= 0 && Number(answer) <= 3;
  if (
    value.some((answer) =>
      allowIncomplete ? answer !== null && !isAnswer(answer) : !isAnswer(answer),
    )
  ) {
    return null;
  }
  return value as (number | null)[];
}

function sanitizeActiveSession(
  value: unknown,
  provider: QuestionProvider,
): ActiveSession | null {
  const source = record(value);
  if (!source || typeof source.id !== "string" || !isPlayCategory(source.category)) return null;
  if (!Array.isArray(source.questionIds) || !isChallengeLength(source.questionIds.length)) {
    return null;
  }
  const ids = source.questionIds;
  const count = ids.length as ChallengeLength;
  if (
    ids.some((id) => typeof id !== "string" || !provider.getById(id)) ||
    new Set(ids).size !== count
  ) {
    return null;
  }
  const answers = validAnswers(source.answers, true, count);
  const currentIndex = source.currentIndex;
  if (
    !answers ||
    !Number.isInteger(currentIndex) ||
    Number(currentIndex) < 0 ||
    Number(currentIndex) >= count
  ) {
    return null;
  }
  if (answers.slice(0, Number(currentIndex)).some((answer) => answer === null)) return null;
  const optionOrders = isValidOptionOrders(source.optionOrders, count)
    ? source.optionOrders.map((order) => [...order] as OptionOrder)
    : undefined;
  return {
    id: source.id,
    category: source.category as PlayCategory,
    questionCount: count,
    questionIds: ids as string[],
    answers,
    currentIndex: Number(currentIndex),
    ...(optionOrders ? { optionOrders } : {}),
  };
}

function sanitizeCompleted(
  value: unknown,
  provider: QuestionProvider,
): CompletedSession | null {
  const source = record(value);
  if (!source || typeof source.id !== "string" || !source.id || !isPlayCategory(source.category)) {
    return null;
  }
  if (!Array.isArray(source.questionIds) || !isChallengeLength(source.questionIds.length)) {
    return null;
  }
  const ids = source.questionIds;
  const count = ids.length as ChallengeLength;
  if (
    ids.some((id) => typeof id !== "string" || !provider.getById(id)) ||
    new Set(ids).size !== count
  ) {
    return null;
  }
  const answers = validAnswers(source.answers, false, count);
  if (
    !answers ||
    typeof source.completedAt !== "string" ||
    !Number.isFinite(Date.parse(source.completedAt))
  ) {
    return null;
  }

  const questions = getSessionQuestions({ questionIds: ids as string[] }, provider);
  if (questions.length !== count) return null;

  // Recompute score from the actual questions and selected answers.
  const score = calculateScore(questions, answers);

  const optionOrders = isValidOptionOrders(source.optionOrders, count)
    ? source.optionOrders.map((order) => [...order] as OptionOrder)
    : undefined;

  return {
    id: source.id,
    category: source.category as PlayCategory,
    questionCount: count,
    questionIds: ids as string[],
    answers,
    score,
    completedAt: source.completedAt,
    ...(isValidDateKey(source.completedDate) ? { completedDate: source.completedDate } : {}),
    ...(optionOrders ? { optionOrders } : {}),
  };
}

function sanitizeHistoryEntry(value: unknown): QuestionHistoryEntry | null {
  const source = record(value);
  if (!source) return null;
  const seenCount = nonNegativeInt(source.seenCount, 0);
  if (seenCount <= 0) return null;
  const lastSeenAt =
    typeof source.lastSeenAt === "string" && Number.isFinite(Date.parse(source.lastSeenAt))
      ? source.lastSeenAt
      : new Date(0).toISOString();
  const lastSeenOrder = nonNegativeInt(source.lastSeenOrder, 0);
  const lastCorrect =
    typeof source.lastCorrect === "boolean" || source.lastCorrect === null
      ? source.lastCorrect
      : null;
  const correctCount = nonNegativeInt(source.correctCount, 0);
  const incorrectCount = nonNegativeInt(source.incorrectCount, 0);
  return { seenCount, lastSeenAt, lastSeenOrder, lastCorrect, correctCount, incorrectCount };
}

function sanitizeQuestionHistory(
  value: unknown,
  provider: QuestionProvider,
): QuestionHistory {
  const source = record(value);
  if (!source) return {};
  const result: QuestionHistory = {};
  for (const [id, rawEntry] of Object.entries(source)) {
    if (!provider.getById(id)) continue;
    const entry = sanitizeHistoryEntry(rawEntry);
    if (entry) result[id] = entry;
  }
  return result;
}

export function sanitizeGameData(
  value: unknown,
  provider: QuestionProvider = localQuestionProvider,
): GameData {
  const source = record(value);
  if (!source) return createDefaultGameData();

  const defaults = createDefaultGameData();

  const rawSessions = Array.isArray(source.recentSessions)
    ? source.recentSessions
        .map((item) => sanitizeCompleted(item, provider))
        .filter((item): item is CompletedSession => item !== null)
    : [];
  const recentSessions = sortSessionsDescending(rawSessions);
  const activeSession = sanitizeActiveSession(source.activeSession, provider);

  // Restore saved questionHistory and seenSequence.
  let questionHistory = sanitizeQuestionHistory(source.questionHistory, provider);
  let seenSequence = nonNegativeInt(source.seenSequence, 0);
  for (const entry of Object.values(questionHistory)) {
    if (entry.lastSeenOrder > seenSequence) seenSequence = entry.lastSeenOrder;
  }

  // Backfill any missing questionHistory entries from completed game history
  // (oldest to newest so lastSeenOrder and lastCorrect match actual play order).
  const chronologicalSessions = [...recentSessions].reverse();
  for (const session of chronologicalSessions) {
    const questions = getSessionQuestions(session, provider);
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      if (!questionHistory[q.id]) {
        seenSequence = getNextSeenOrder(questionHistory, seenSequence);
        questionHistory = recordQuestionOutcome(
          questionHistory,
          q.id,
          session.answers[i] === q.answerIndex,
          session.completedAt,
          seenSequence,
          false,
        );
      }
    }
  }

  // Also ensure displayed questions from an active/incomplete session are tracked as seen.
  if (activeSession) {
    for (let i = 0; i <= activeSession.currentIndex; i += 1) {
      const id = activeSession.questionIds[i];
      const question = provider.getById(id);
      if (!question) continue;
      const answer = activeSession.answers[i];
      if (!questionHistory[id]) {
        seenSequence = getNextSeenOrder(questionHistory, seenSequence);
        if (answer !== null) {
          questionHistory = recordQuestionOutcome(
            questionHistory,
            id,
            answer === question.answerIndex,
            new Date().toISOString(),
            seenSequence,
            false,
          );
        } else {
          questionHistory = recordQuestionSeen(
            questionHistory,
            id,
            new Date().toISOString(),
            seenSequence,
          );
        }
      }
    }
  }

  // Preserve ALL seen question IDs without arbitrary truncation.
  const recentSet = new Set<string>();
  if (Array.isArray(source.recentQuestionIds)) {
    for (const id of source.recentQuestionIds) {
      if (typeof id === "string" && provider.getById(id)) {
        recentSet.add(id);
      }
    }
  }
  for (const id of Object.keys(questionHistory)) {
    recentSet.add(id);
  }

  // Derive every statistic and streak strictly from completed game history.
  const stats = deriveProgressStats(recentSessions, undefined, provider);
  const settings = record(source.settings);

  return {
    ...defaults,
    ...stats,
    recentQuestionIds: Array.from(recentSet),
    questionHistory,
    seenSequence,
    recentSessions,
    activeSession,
    settings: {
      soundEnabled: typeof settings?.soundEnabled === "boolean" ? settings.soundEnabled : false,
      vibrationEnabled:
        typeof settings?.vibrationEnabled === "boolean" ? settings.vibrationEnabled : false,
    },
  };
}

export async function loadGameData(
  provider: QuestionProvider = localQuestionProvider,
): Promise<GameData> {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (!saved) return createDefaultGameData();
  try {
    return sanitizeGameData(JSON.parse(saved) as unknown, provider);
  } catch {
    return createDefaultGameData();
  }
}

export async function saveGameData(data: GameData): Promise<void> {
  const serialized = JSON.stringify(data);
  window.localStorage.setItem(STORAGE_KEY, serialized);
}

export async function clearGameData(): Promise<void> {
  window.localStorage.removeItem(STORAGE_KEY);
}
