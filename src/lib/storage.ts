import { QUESTIONS, type PlayCategory } from "@/data/questions";
import {
  calculateScore,
  createDefaultGameData,
  deriveProgressStats,
  getSessionQuestions,
  isPlayCategory,
  isValidDateKey,
  sortSessionsDescending,
  type ActiveSession,
  type CompletedSession,
  type GameData,
} from "@/lib/game";

const STORAGE_KEY = "think-first.progress.v1";

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : null;
}

function validAnswers(value: unknown, allowIncomplete: true): (number | null)[] | null;
function validAnswers(value: unknown, allowIncomplete: false): number[] | null;
function validAnswers(value: unknown, allowIncomplete: boolean): (number | null)[] | null {
  if (!Array.isArray(value) || value.length !== 5) return null;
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

function sanitizeActiveSession(value: unknown): ActiveSession | null {
  const source = record(value);
  if (!source || typeof source.id !== "string" || !isPlayCategory(source.category)) return null;
  if (!Array.isArray(source.questionIds) || source.questionIds.length !== 5) return null;
  const ids = source.questionIds;
  if (
    ids.some((id) => typeof id !== "string" || !QUESTIONS.some((question) => question.id === id)) ||
    new Set(ids).size !== 5
  ) {
    return null;
  }
  const answers = validAnswers(source.answers, true);
  const currentIndex = source.currentIndex;
  if (
    !answers ||
    !Number.isInteger(currentIndex) ||
    Number(currentIndex) < 0 ||
    Number(currentIndex) > 4
  ) {
    return null;
  }
  if (answers.slice(0, Number(currentIndex)).some((answer) => answer === null)) return null;
  return {
    id: source.id,
    category: source.category as PlayCategory,
    questionIds: ids as string[],
    answers,
    currentIndex: Number(currentIndex),
  };
}

function sanitizeCompleted(value: unknown): CompletedSession | null {
  const source = record(value);
  if (!source || typeof source.id !== "string" || !source.id || !isPlayCategory(source.category)) {
    return null;
  }
  if (!Array.isArray(source.questionIds) || source.questionIds.length !== 5) return null;
  const ids = source.questionIds;
  if (
    ids.some((id) => typeof id !== "string" || !QUESTIONS.some((question) => question.id === id)) ||
    new Set(ids).size !== 5
  ) {
    return null;
  }
  const answers = validAnswers(source.answers, false);
  if (
    !answers ||
    typeof source.completedAt !== "string" ||
    !Number.isFinite(Date.parse(source.completedAt))
  ) {
    return null;
  }

  const questions = getSessionQuestions({ questionIds: ids as string[] });
  if (questions.length !== 5) return null;

  // Recompute score from the actual questions and selected answers.
  const score = calculateScore(questions, answers);

  return {
    id: source.id,
    category: source.category as PlayCategory,
    questionIds: ids as string[],
    answers,
    score,
    completedAt: source.completedAt,
    ...(isValidDateKey(source.completedDate) ? { completedDate: source.completedDate } : {}),
  };
}

export function sanitizeGameData(value: unknown): GameData {
  const source = record(value);
  if (!source) return createDefaultGameData();

  const defaults = createDefaultGameData();

  const recentQuestionIds = Array.isArray(source.recentQuestionIds)
    ? source.recentQuestionIds
        .filter(
          (id): id is string =>
            typeof id === "string" && QUESTIONS.some((question) => question.id === id),
        )
        .slice(-100)
    : [];

  // Preserve ALL valid completed sessions in reverse chronological order (no truncation cap).
  const rawSessions = Array.isArray(source.recentSessions)
    ? source.recentSessions
        .map(sanitizeCompleted)
        .filter((item): item is CompletedSession => item !== null)
    : [];
  const recentSessions = sortSessionsDescending(rawSessions);

  // Derive every statistic and streak strictly from completed game history.
  const stats = deriveProgressStats(recentSessions);
  const settings = record(source.settings);

  return {
    ...defaults,
    ...stats,
    recentQuestionIds,
    recentSessions,
    activeSession: sanitizeActiveSession(source.activeSession),
    settings: {
      soundEnabled: typeof settings?.soundEnabled === "boolean" ? settings.soundEnabled : false,
      vibrationEnabled:
        typeof settings?.vibrationEnabled === "boolean" ? settings.vibrationEnabled : false,
    },
  };
}

export async function loadGameData(): Promise<GameData> {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (!saved) return createDefaultGameData();
  try {
    return sanitizeGameData(JSON.parse(saved) as unknown);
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
