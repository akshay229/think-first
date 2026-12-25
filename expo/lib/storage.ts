import AsyncStorage from "@react-native-async-storage/async-storage";
import { QUESTION_CATEGORIES, QUESTIONS, type PlayCategory, type QuestionCategory } from "@/data/questions";
import {
  createDefaultGameData,
  isPlayCategory,
  type ActiveSession,
  type CompletedSession,
  type GameData,
} from "@/lib/game";

const STORAGE_KEY = "think-first.progress.v1";
let writeQueue: Promise<void> = Promise.resolve();

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : null;
}

function count(value: unknown, fallback = 0): number {
  return Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : fallback;
}

function validDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return date.getUTCFullYear() === Number(y) && date.getUTCMonth() === Number(m) - 1 && date.getUTCDate() === Number(d);
}

function validAnswers(value: unknown, allowIncomplete: true): (number | null)[] | null;
function validAnswers(value: unknown, allowIncomplete: false): number[] | null;
function validAnswers(value: unknown, allowIncomplete: boolean): (number | null)[] | null {
  if (!Array.isArray(value) || value.length !== 5) return null;
  const isAnswer = (answer: unknown): answer is number => Number.isInteger(answer) && Number(answer) >= 0 && Number(answer) <= 3;
  if (value.some((answer) => (allowIncomplete ? answer !== null && !isAnswer(answer) : !isAnswer(answer)))) return null;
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
  if (!answers || !Number.isInteger(currentIndex) || Number(currentIndex) < 0 || Number(currentIndex) > 4) return null;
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
  if (!source || typeof source.id !== "string" || !isPlayCategory(source.category)) return null;
  if (!Array.isArray(source.questionIds) || source.questionIds.length !== 5) return null;
  const ids = source.questionIds;
  if (
    ids.some((id) => typeof id !== "string" || !QUESTIONS.some((question) => question.id === id)) ||
    new Set(ids).size !== 5
  ) {
    return null;
  }
  const answers = validAnswers(source.answers, false);
  const score = count(source.score, -1);
  if (!answers || score < 0 || score > 5 || typeof source.completedAt !== "string" || !Number.isFinite(Date.parse(source.completedAt))) {
    return null;
  }
  return {
    id: source.id,
    category: source.category as PlayCategory,
    questionIds: ids as string[],
    answers,
    score,
    completedAt: source.completedAt,
  };
}

export function sanitizeGameData(value: unknown): GameData {
  const source = record(value);
  if (!source) return createDefaultGameData();

  const defaults = createDefaultGameData();
  const rawCategories = record(source.categoryProgress);
  const categoryProgress = Object.fromEntries(
    QUESTION_CATEGORIES.map((category) => {
      const progress = record(rawCategories?.[category]);
      const answered = count(progress?.answered);
      return [category, { answered, correct: Math.min(answered, count(progress?.correct)) }];
    }),
  ) as Record<QuestionCategory, { answered: number; correct: number }>;

  const recentQuestionIds = Array.isArray(source.recentQuestionIds)
    ? source.recentQuestionIds.filter(
        (id): id is string => typeof id === "string" && QUESTIONS.some((question) => question.id === id),
      ).slice(-100)
    : [];
  const recentSessions = Array.isArray(source.recentSessions)
    ? source.recentSessions.map(sanitizeCompleted).filter((item): item is CompletedSession => item !== null).slice(0, 10)
    : [];
  const settings = record(source.settings);
  const currentStreak = count(source.currentStreak);

  return {
    ...defaults,
    currentStreak,
    longestStreak: Math.max(currentStreak, count(source.longestStreak)),
    lastPlayedDate: validDateKey(source.lastPlayedDate) ? source.lastPlayedDate : null,
    bestScore: Math.min(5, count(source.bestScore)),
    totalAnswered: count(source.totalAnswered),
    totalCorrect: Math.min(count(source.totalAnswered), count(source.totalCorrect)),
    categoryProgress,
    recentQuestionIds,
    recentSessions,
    activeSession: sanitizeActiveSession(source.activeSession),
    settings: {
      soundEnabled: typeof settings?.soundEnabled === "boolean" ? settings.soundEnabled : false,
      vibrationEnabled: typeof settings?.vibrationEnabled === "boolean" ? settings.vibrationEnabled : false,
    },
  };
}

export async function loadGameData(): Promise<GameData> {
  const saved = await AsyncStorage.getItem(STORAGE_KEY);
  if (!saved) return createDefaultGameData();
  try {
    return sanitizeGameData(JSON.parse(saved) as unknown);
  } catch {
    return createDefaultGameData();
  }
}

export function saveGameData(data: GameData): Promise<void> {
  const serialized = JSON.stringify(data);
  writeQueue = writeQueue.catch(() => undefined).then(() => AsyncStorage.setItem(STORAGE_KEY, serialized));
  return writeQueue;
}

export async function clearGameData(): Promise<void> {
  writeQueue = writeQueue.catch(() => undefined).then(() => AsyncStorage.removeItem(STORAGE_KEY));
  return writeQueue;
}