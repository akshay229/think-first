import {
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
};

export type GameData = {
  currentStreak: number;
  longestStreak: number;
  lastPlayedDate: string | null;
  bestScore: number;
  totalAnswered: number;
  totalCorrect: number;
  categoryProgress: Record<QuestionCategory, CategoryProgress>;
  recentQuestionIds: string[];
  recentSessions: CompletedSession[];
  activeSession: ActiveSession | null;
  settings: UserSettings;
};

export function createDefaultGameData(): GameData {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastPlayedDate: null,
    bestScore: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    categoryProgress: Object.fromEntries(
      QUESTION_CATEGORIES.map((category) => [category, { answered: 0, correct: 0 }]),
    ) as Record<QuestionCategory, CategoryProgress>,
    recentQuestionIds: [],
    recentSessions: [],
    activeSession: null,
    settings: { soundEnabled: false, vibrationEnabled: false },
  };
}

export function isPlayCategory(value: unknown): value is PlayCategory {
  return value === "Mixed Challenge" || QUESTION_CATEGORIES.some((category) => category === value);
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
    id: `${now.toString(36)}-${Math.floor(random() * 1_000_000).toString(36)}`,
    category,
    questionIds: shuffled.slice(0, 5).map((question) => question.id),
    answers: [null, null, null, null, null],
    currentIndex: 0,
  };
}

export function getSessionQuestions(session: ActiveSession): Question[] {
  return session.questionIds
    .map((id) => QUESTIONS.find((question) => question.id === id))
    .filter((question): question is Question => question !== undefined);
}

export function calculateScore(questions: readonly Question[], answers: readonly (number | null)[]): number {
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

function dayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    return null;
  }
  return Math.floor(parsed.getTime() / 86_400_000);
}

export function calendarDayDifference(previous: string, current: string): number | null {
  const previousDay = dayNumber(previous);
  const currentDay = dayNumber(current);
  if (previousDay === null || currentDay === null) return null;
  return currentDay - previousDay;
}

export function getVisibleStreak(data: Pick<GameData, "currentStreak" | "lastPlayedDate">, today = localDateKey()): number {
  if (!data.lastPlayedDate) return 0;
  const difference = calendarDayDifference(data.lastPlayedDate, today);
  return difference !== null && difference >= 0 && difference <= 1 ? data.currentStreak : 0;
}

export function getAccuracy(correct: number, answered: number): number {
  return answered > 0 ? Math.round((correct / answered) * 100) : 0;
}

export function completeSessionData(
  data: GameData,
  session: ActiveSession,
  today = localDateKey(),
  completedAt = new Date().toISOString(),
): GameData | null {
  const questions = getSessionQuestions(session);
  if (questions.length !== 5 || session.answers.length !== 5 || session.answers.some((answer) => answer === null)) {
    return null;
  }

  const answers = session.answers as number[];
  const score = calculateScore(questions, answers);
  const categoryProgress = { ...data.categoryProgress };
  for (let index = 0; index < questions.length; index += 1) {
    const question = questions[index];
    const previous = categoryProgress[question.category] ?? { answered: 0, correct: 0 };
    categoryProgress[question.category] = {
      answered: previous.answered + 1,
      correct: previous.correct + (answers[index] === question.answerIndex ? 1 : 0),
    };
  }

  const dayGap = data.lastPlayedDate ? calendarDayDifference(data.lastPlayedDate, today) : null;
  const currentStreak =
    dayGap === 0
      ? data.currentStreak
      : dayGap === 1
        ? data.currentStreak + 1
        : 1;

  const completed: CompletedSession = {
    id: session.id,
    category: session.category,
    questionIds: [...session.questionIds],
    answers,
    score,
    completedAt,
  };

  return {
    ...data,
    currentStreak,
    longestStreak: Math.max(data.longestStreak, currentStreak),
    lastPlayedDate: today,
    bestScore: Math.max(data.bestScore, score),
    totalAnswered: data.totalAnswered + 5,
    totalCorrect: data.totalCorrect + score,
    categoryProgress,
    recentQuestionIds: [...data.recentQuestionIds, ...session.questionIds].slice(-100),
    recentSessions: [completed, ...data.recentSessions.filter((item) => item.id !== session.id)].slice(0, 10),
    activeSession: null,
  };
}