import {
  QUESTION_BY_ID,
  QUESTION_CATEGORIES,
  QUESTIONS,
  type PlayCategory,
  type Question,
  type QuestionCategory,
} from "@/data/questions";

export type CategoryProgress = { answered: number; correct: number };
export type UserSettings = { soundEnabled: boolean; vibrationEnabled: boolean };

export type ActiveSession = {
  id: string;
  category: PlayCategory;
  questionIds: string[];
  answers: (number | null)[];
  currentIndex: number;
};

export type CompletedSession = {
  id: string;
  category: PlayCategory;
  questionIds: string[];
  answers: number[];
  score: number;
  completedAt: string;
  completedDate?: string;
};

export type ProgressStats = {
  totalGames: number;
  totalAnswered: number;
  totalCorrect: number;
  accuracy: number;
  bestScore: number;
  currentStreak: number;
  longestStreak: number;
  lastPlayedDate: string | null;
  categoryProgress: Record<QuestionCategory, CategoryProgress>;
};

export type GameData = {
  currentStreak: number;
  longestStreak: number;
  lastPlayedDate: string | null;
  bestScore: number;
  totalGames: number;
  totalAnswered: number;
  totalCorrect: number;
  categoryProgress: Record<QuestionCategory, CategoryProgress>;
  recentQuestionIds: string[];
  recentSessions: CompletedSession[];
  activeSession: ActiveSession | null;
  settings: UserSettings;
};

function createEmptyCategoryProgress(): Record<QuestionCategory, CategoryProgress> {
  return Object.fromEntries(
    QUESTION_CATEGORIES.map((category) => [category, { answered: 0, correct: 0 }]),
  ) as Record<QuestionCategory, CategoryProgress>;
}

export function createDefaultGameData(): GameData {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastPlayedDate: null,
    bestScore: 0,
    totalGames: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    categoryProgress: createEmptyCategoryProgress(),
    recentQuestionIds: [],
    recentSessions: [],
    activeSession: null,
    settings: { soundEnabled: false, vibrationEnabled: false },
  };
}

export function isPlayCategory(value: unknown): value is PlayCategory {
  return value === "Mixed Challenge" || QUESTION_CATEGORIES.some((category) => category === value);
}

function generateSessionId(now: number, random: () => number): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${now.toString(36)}-${Math.floor(random() * 1_000_000_000).toString(36)}`;
}

export function makeSession(
  category: PlayCategory,
  recentQuestionIds: readonly string[],
  random: () => number = Math.random,
  now: number = Date.now(),
): ActiveSession | null {
  const eligible =
    category === "Mixed Challenge"
      ? QUESTIONS
      : QUESTIONS.filter((question) => question.category === category);
  const recent = new Set(recentQuestionIds);
  const unseen = eligible.filter((question) => !recent.has(question.id));
  const pool = unseen.length >= 5 ? unseen : eligible;
  if (pool.length < 5) return null;

  const shuffled = [...pool];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }

  return {
    id: generateSessionId(now, random),
    category,
    questionIds: shuffled.slice(0, 5).map((question) => question.id),
    answers: [null, null, null, null, null],
    currentIndex: 0,
  };
}

export function getSessionQuestions(session: Pick<ActiveSession, "questionIds">): Question[] {
  return session.questionIds
    .map((id) => QUESTION_BY_ID.get(id))
    .filter((question): question is Question => question !== undefined);
}

export function calculateScore(
  questions: readonly Question[],
  answers: readonly (number | null)[],
): number {
  return questions.reduce(
    (score, question, index) => score + (answers[index] === question.answerIndex ? 1 : 0),
    0,
  );
}

export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function dayNumber(dateKey: string): number | null {
  if (!isValidDateKey(dateKey)) return null;
  const [, yearText, monthText, dayText] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)!;
  const parsed = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)));
  return Math.floor(parsed.getTime() / 86_400_000);
}

export function calendarDayDifference(previous: string, current: string): number | null {
  const previousDay = dayNumber(previous);
  const currentDay = dayNumber(current);
  if (previousDay === null || currentDay === null) return null;
  return currentDay - previousDay;
}

export function sessionLocalDateKey(session: Pick<CompletedSession, "completedAt" | "completedDate">): string | null {
  if (session.completedDate && isValidDateKey(session.completedDate)) {
    return session.completedDate;
  }
  const timestamp = Date.parse(session.completedAt);
  if (!Number.isFinite(timestamp)) return null;
  return localDateKey(new Date(timestamp));
}

export function sortSessionsDescending(sessions: readonly CompletedSession[]): CompletedSession[] {
  const seen = new Set<string>();
  const unique: CompletedSession[] = [];
  for (const session of sessions) {
    if (seen.has(session.id)) continue;
    seen.add(session.id);
    unique.push(session);
  }
  return unique.sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
}

export function calculateStreaks(
  sessions: readonly CompletedSession[],
  today: string = localDateKey(),
): { currentStreak: number; longestStreak: number; lastPlayedDate: string | null } {
  const uniqueDates = Array.from(
    new Set(
      sessions
        .map((session) => sessionLocalDateKey(session))
        .filter((dateKey): dateKey is string => dateKey !== null),
    ),
  ).sort((a, b) => (dayNumber(a) ?? 0) - (dayNumber(b) ?? 0));

  if (uniqueDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastPlayedDate: null };
  }

  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueDates.length; i += 1) {
    const gap = calendarDayDifference(uniqueDates[i - 1], uniqueDates[i]);
    if (gap === 1) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else if (gap !== 0) {
      running = 1;
    }
  }

  const lastPlayedDate = uniqueDates[uniqueDates.length - 1];
  const gapToToday = calendarDayDifference(lastPlayedDate, today);
  let currentStreak = 0;

  if (gapToToday !== null && gapToToday >= 0 && gapToToday <= 1) {
    currentStreak = 1;
    for (let i = uniqueDates.length - 1; i > 0; i -= 1) {
      const gap = calendarDayDifference(uniqueDates[i - 1], uniqueDates[i]);
      if (gap === 1) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  return { currentStreak, longestStreak, lastPlayedDate };
}

export function getAccuracy(correct: number, answered: number): number {
  return answered > 0 ? Math.round((correct / answered) * 100) : 0;
}

export function deriveProgressStats(
  sessions: readonly CompletedSession[],
  today: string = localDateKey(),
): ProgressStats {
  const ordered = sortSessionsDescending(sessions);
  const categoryProgress = createEmptyCategoryProgress();
  let totalAnswered = 0;
  let totalCorrect = 0;
  let bestScore = 0;

  for (const session of ordered) {
    const questions = getSessionQuestions(session);
    if (questions.length !== 5 || session.answers.length !== 5) continue;
    const score = calculateScore(questions, session.answers);
    totalAnswered += 5;
    totalCorrect += score;
    if (score > bestScore) bestScore = score;

    for (let i = 0; i < questions.length; i += 1) {
      const question = questions[i];
      const bucket = categoryProgress[question.category];
      bucket.answered += 1;
      if (session.answers[i] === question.answerIndex) {
        bucket.correct += 1;
      }
    }
  }

  const { currentStreak, longestStreak, lastPlayedDate } = calculateStreaks(ordered, today);

  return {
    totalGames: ordered.length,
    totalAnswered,
    totalCorrect,
    accuracy: getAccuracy(totalCorrect, totalAnswered),
    bestScore,
    currentStreak,
    longestStreak,
    lastPlayedDate,
    categoryProgress,
  };
}

export function getVisibleStreak(
  data: Pick<GameData, "currentStreak" | "lastPlayedDate" | "recentSessions">,
  today = localDateKey(),
): number {
  if (data.recentSessions.length > 0) {
    return calculateStreaks(data.recentSessions, today).currentStreak;
  }
  return 0;
}

export function formatActivityDate(isoString: string): string {
  const date = new Date(isoString);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatActivityTime(isoString: string): string {
  const date = new Date(isoString);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function completeSessionData(
  data: GameData,
  session: ActiveSession,
  today = localDateKey(),
  completedAt = new Date().toISOString(),
): GameData | null {
  const questions = getSessionQuestions(session);
  if (
    questions.length !== 5 ||
    session.answers.length !== 5 ||
    session.answers.some((answer) => answer === null)
  ) {
    return null;
  }

  // Never overwrite an already saved game record.
  if (data.recentSessions.some((item) => item.id === session.id)) {
    return { ...data, activeSession: null };
  }

  const answers = [...(session.answers as number[])];
  const score = calculateScore(questions, answers);

  const completed: CompletedSession = {
    id: session.id,
    category: session.category,
    questionIds: [...session.questionIds],
    answers,
    score,
    completedAt,
    completedDate: today,
  };

  const recentSessions = sortSessionsDescending([completed, ...data.recentSessions]);
  const stats = deriveProgressStats(recentSessions, today);

  return {
    ...data,
    ...stats,
    recentQuestionIds: [...data.recentQuestionIds, ...session.questionIds].slice(-100),
    recentSessions,
    activeSession: null,
  };
}