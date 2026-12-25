import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { type PlayCategory } from "@/data/questions";
import {
  completeSessionData,
  createDefaultGameData,
  DEFAULT_CHALLENGE_LENGTH,
  deriveProgressStats,
  makeSession,
  markQuestionSeenData,
  quitSessionData,
  recordDisplayedAnswerOutcome,
  type ChallengeLength,
  type GameData,
  type ProgressStats,
  type UserSettings,
} from "@/lib/game";
import { loadGameData, saveGameData } from "@/lib/storage";

type AdvanceResult = { completed: false; moved: boolean } | { completed: true; score: number };

type GameContextValue = {
  data: GameData;
  stats: ProgressStats;
  ready: boolean;
  saveError: boolean;
  startSession: (category: PlayCategory, count?: ChallengeLength) => boolean;
  answerQuestion: (answerIndex: number) => boolean;
  advanceQuestion: () => AdvanceResult;
  quitSession: () => void;
  updateSettings: (settings: Partial<UserSettings>) => void;
  importProgressData: (next: GameData) => void;
  resetProgress: () => void;
  retrySave: () => void;
};

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<GameData>(() => createDefaultGameData());
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const dataRef = useRef(data);
  const saveAttempt = useRef(0);

  useEffect(() => {
    let active = true;
    loadGameData()
      .then((loaded) => {
        if (!active) return;
        dataRef.current = loaded;
        setData(loaded);
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        setSaveError(true);
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const commit = useCallback((next: GameData) => {
    dataRef.current = next;
    setData(next);
    const attempt = ++saveAttempt.current;
    void saveGameData(next)
      .then(() => {
        if (attempt === saveAttempt.current) setSaveError(false);
      })
      .catch(() => {
        if (attempt === saveAttempt.current) setSaveError(true);
      });
  }, []);

  const startSession = useCallback(
    (category: PlayCategory, count: ChallengeLength = DEFAULT_CHALLENGE_LENGTH) => {
      const current = dataRef.current;
      if (!ready || current.activeSession) return false;
      const session = makeSession(category, current.recentQuestionIds, Math.random, Date.now(), {
        questionHistory: current.questionHistory,
        recentSessions: current.recentSessions,
        totalCompletedGames: current.totalGames,
        count,
      });
      if (!session) return false;
      // Record the first displayed question as seen immediately so abandoned/quit games track it.
      const withActive: GameData = { ...current, activeSession: session };
      const next = markQuestionSeenData(withActive, session.questionIds[0]);
      commit(next);
      return true;
    },
    [commit, ready],
  );

  const answerQuestion = useCallback(
    (answerIndex: number) => {
      const current = dataRef.current;
      const session = current.activeSession;
      if (!session || !ready || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) {
        return false;
      }
      if (session.answers[session.currentIndex] !== null) return false;
      const answers = [...session.answers];
      answers[session.currentIndex] = answerIndex;
      const questionId = session.questionIds[session.currentIndex];
      const withAnswer: GameData = { ...current, activeSession: { ...session, answers } };
      // Record the question's outcome in questionHistory (does NOT alter completed stats).
      const next = recordDisplayedAnswerOutcome(withAnswer, questionId, answerIndex);
      commit(next);
      return true;
    },
    [commit, ready],
  );

  const advanceQuestion = useCallback((): AdvanceResult => {
    const current = dataRef.current;
    const session = current.activeSession;
    if (!session || session.answers[session.currentIndex] === null) {
      return { completed: false, moved: false };
    }
    if (session.currentIndex < session.questionIds.length - 1) {
      const nextIndex = session.currentIndex + 1;
      const nextQuestionId = session.questionIds[nextIndex];
      const moved: GameData = {
        ...current,
        activeSession: { ...session, currentIndex: nextIndex },
      };
      // Track the newly displayed question as seen.
      commit(markQuestionSeenData(moved, nextQuestionId));
      return { completed: false, moved: true };
    }
    const completed = completeSessionData(current, session);
    if (!completed) return { completed: false, moved: false };
    const saved = completed.recentSessions.find((item) => item.id === session.id);
    const score = saved?.score ?? 0;
    commit(completed);
    return { completed: true, score };
  }, [commit]);

  const quitSession = useCallback(() => {
    const current = dataRef.current;
    if (!current.activeSession) return;
    commit(quitSessionData(current));
  }, [commit]);

  const updateSettings = useCallback(
    (settings: Partial<UserSettings>) => {
      const current = dataRef.current;
      commit({ ...current, settings: { ...current.settings, ...settings } });
    },
    [commit],
  );

  const importProgressData = useCallback(
    (next: GameData) => {
      commit(next);
    },
    [commit],
  );

  const resetProgress = useCallback(() => {
    const current = dataRef.current;
    commit({ ...createDefaultGameData(), settings: current.settings });
  }, [commit]);

  const retrySave = useCallback(() => commit(dataRef.current), [commit]);

  const stats = useMemo(() => deriveProgressStats(data.recentSessions), [data.recentSessions]);

  const value = useMemo(
    () => ({
      data,
      stats,
      ready,
      saveError,
      startSession,
      answerQuestion,
      advanceQuestion,
      quitSession,
      updateSettings,
      importProgressData,
      resetProgress,
      retrySave,
    }),
    [
      data,
      stats,
      ready,
      saveError,
      startSession,
      answerQuestion,
      advanceQuestion,
      quitSession,
      updateSettings,
      importProgressData,
      resetProgress,
      retrySave,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error("useGame must be used inside GameProvider");
  return value;
}
