import { useRef, useState } from "react";
import { CompletedHistoryList } from "@/components/CompletedHistoryList";
import { QuitChallengeDialog } from "@/components/QuitChallengeDialog";
import { ShareButton } from "@/components/ShareButton";
import { QUESTION_CATEGORIES, type PlayCategory } from "@/data/questions";
import {
  CHALLENGE_LENGTH_META,
  CHALLENGE_LENGTHS,
  DEFAULT_CHALLENGE_LENGTH,
  getChallengeLengthLabel,
  getRecentCompletedSessions,
  getSessionQuestionCount,
  HOME_RECENT_ACTIVITY_LIMIT,
  type ChallengeLength,
} from "@/lib/game";
import { useGame } from "@/lib/game-context";

const categoryDetails: Record<(typeof QUESTION_CATEGORIES)[number], string> = {
  "Everyday Science": "Simple science, easy to forget",
  "Logical Thinking": "Patterns, rules and conclusions",
  "Real-World Thinking": "Claims, choices and useful context",
  "Fact or Myth": "Check familiar statements",
  "AI vs You": "Find the gap in an AI's answer",
};

function formattedDate() {
  return new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(
    new Date(),
  );
}

export function PlayHomeScreen({
  onOpenPlay,
  onOpenSessionReview,
  onOpenProgress,
}: {
  onOpenPlay: () => void;
  onOpenSessionReview: (sessionId: string) => void;
  onOpenProgress: () => void;
}) {
  const { data, stats, ready, saveError, startSession, quitSession, retrySave } = useGame();
  const [selectedCategory, setSelectedCategory] = useState<PlayCategory>("Mixed Challenge");
  const [questionCount, setQuestionCount] = useState<ChallengeLength>(DEFAULT_CHALLENGE_LENGTH);
  const [showQuitDialog, setShowQuitDialog] = useState(false);
  const quitTriggerRef = useRef<HTMLButtonElement | null>(null);

  const activeSession = data.activeSession;
  const activeTotal = activeSession ? getSessionQuestionCount(activeSession) : 0;
  const activeCurrent = activeSession ? activeSession.currentIndex + 1 : 0;
  const activeLengthLabel = activeSession ? getChallengeLengthLabel(activeTotal) : "";
  const activeProgressPercent =
    activeTotal > 0 ? Math.min(100, Math.max(0, (activeCurrent / activeTotal) * 100)) : 0;

  const recentActivity = getRecentCompletedSessions(
    data.recentSessions,
    HOME_RECENT_ACTIVITY_LIMIT,
  );
  const totalCompleted = data.recentSessions.length;

  const startSelected = () => {
    if (!ready || activeSession) return;
    if (startSession(selectedCategory, questionCount)) onOpenPlay();
  };

  const startCategory = (category: PlayCategory) => {
    if (!ready || activeSession) return;
    setSelectedCategory(category);
    if (startSession(category, questionCount)) onOpenPlay();
  };

  const handleConfirmQuit = () => {
    setShowQuitDialog(false);
    quitSession();
  };

  const handleLengthKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!ready || activeSession) return;
    const currentIndex = CHALLENGE_LENGTHS.indexOf(questionCount);
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setQuestionCount(CHALLENGE_LENGTHS[(currentIndex + 1) % CHALLENGE_LENGTHS.length]);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setQuestionCount(
        CHALLENGE_LENGTHS[(currentIndex - 1 + CHALLENGE_LENGTHS.length) % CHALLENGE_LENGTHS.length],
      );
    }
  };

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-[calc(148px+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[15px] font-semibold tracking-[1.4px] text-primary">THINK FIRST</span>
        <span className="text-[13px] text-muted-foreground">{formattedDate()}</span>
      </div>

      <section className="mt-8">
        <h1 className="text-[34px] font-semibold leading-[42px] text-foreground">
          Think for yourself.
        </h1>
        <p className="mt-2 text-[17px] leading-[23px] text-muted-foreground">
          Choose your challenge. Gain a fresh perspective.
        </p>
      </section>

      <section className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="flex min-h-[74px] flex-col justify-center rounded-card bg-card px-3">
          <div className="text-[22px] font-semibold leading-[26px] text-foreground">
            {stats.currentStreak}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">day streak</div>
        </div>
        <div className="flex min-h-[74px] flex-col justify-center rounded-card bg-card px-3">
          <div className="text-[22px] font-semibold leading-[26px] text-foreground">
            {stats.totalGames}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">games played</div>
        </div>
        <div className="flex min-h-[74px] flex-col justify-center rounded-card bg-card px-3">
          <div className="text-[22px] font-semibold leading-[26px] text-foreground">
            {stats.totalGames > 0 ? `${stats.bestScore}/${stats.bestScoreTotal}` : "—"}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">best score</div>
        </div>
        <div className="flex min-h-[74px] flex-col justify-center rounded-card bg-card px-3">
          <div className="text-[22px] font-semibold leading-[26px] text-foreground">
            {stats.totalGames > 0 ? `${stats.accuracy}%` : "—"}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">accuracy</div>
        </div>
      </section>

      {activeSession ? (
        <section
          aria-labelledby="ongoing-challenge-heading"
          className="mt-7 rounded-card border border-primary/40 bg-card p-5"
        >
          <div className="text-[12px] font-semibold tracking-[1px] text-primary">
            IN PROGRESS
          </div>
          <h2
            id="ongoing-challenge-heading"
            className="mt-1 text-[20px] font-semibold leading-[26px] text-foreground"
          >
            Your ongoing challenge
          </h2>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[16px] font-semibold text-foreground">
              {activeSession.category}
            </span>
            <span className="text-[13px] font-medium text-muted-foreground">
              {activeLengthLabel} · {activeTotal} questions
            </span>
          </div>
          <div className="mt-2 text-[14px] text-muted-foreground">
            Question {activeCurrent} of {activeTotal}
          </div>
          <div
            className="mt-2.5 h-[6px] w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={activeTotal}
            aria-valuenow={activeCurrent}
            aria-label={`Question ${activeCurrent} of ${activeTotal}`}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${activeProgressPercent}%` }}
            />
          </div>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onOpenPlay}
              disabled={!ready}
              className="flex min-h-[52px] flex-1 items-center justify-center rounded-control bg-primary px-5 text-[16px] font-semibold text-primary-foreground transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80 disabled:opacity-50"
            >
              Continue Challenge
            </button>
            <button
              ref={quitTriggerRef}
              type="button"
              onClick={() => setShowQuitDialog(true)}
              disabled={!ready}
              className="flex min-h-[52px] items-center justify-center rounded-control border border-destructive/40 bg-transparent px-5 text-[15px] font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive active:opacity-80 disabled:opacity-50 sm:w-auto"
            >
              Quit Challenge
            </button>
          </div>
          <p className="mt-3 text-[13px] leading-[19px] text-muted-foreground">
            New challenges are hidden while this one is in progress. Finish or quit to start a new
            challenge.
          </p>
        </section>
      ) : (
        <>
          <section className="mt-7">
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
              <h2 id="challenge-length-label" className="text-[15px] font-semibold text-foreground">
                Challenge length
              </h2>
              <span className="text-[12px] text-muted-foreground">Times are estimates</span>
            </div>
            <div
              role="radiogroup"
              aria-labelledby="challenge-length-label"
              onKeyDown={handleLengthKeyDown}
              className="grid grid-cols-3 gap-2"
            >
              {CHALLENGE_LENGTHS.map((length) => {
                const meta = CHALLENGE_LENGTH_META[length];
                const selected = questionCount === length;
                return (
                  <button
                    key={length}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    disabled={!ready}
                    onClick={() => setQuestionCount(length)}
                    className={`flex min-h-[78px] flex-col items-center justify-center rounded-control border px-2 py-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80 disabled:opacity-50 ${
                      selected
                        ? "border-primary bg-secondary text-primary"
                        : "border-border bg-card text-foreground hover:bg-secondary/40"
                    }`}
                  >
                    <span className="text-[14px] font-semibold leading-[18px]">{meta.label}</span>
                    <span className="mt-0.5 text-[13px] font-medium leading-[17px] text-foreground">
                      {length} Qs
                    </span>
                    <span className="mt-0.5 text-[11px] leading-[15px] text-muted-foreground">
                      {meta.estimate}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <button
            type="button"
            aria-label={`Play ${selectedCategory}, ${questionCount} questions`}
            disabled={!ready}
            onClick={startSelected}
            className="mt-5 flex min-h-[56px] w-full items-center justify-center rounded-control bg-primary px-5 text-[17px] font-semibold text-primary-foreground transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80 disabled:opacity-50"
          >
            {selectedCategory === "Mixed Challenge"
              ? `Play Mixed Challenge (${questionCount} Qs)`
              : `Play ${selectedCategory} (${questionCount} Qs)`}
          </button>

          <section className="mt-8">
            <h2 className="mb-3 text-[15px] font-semibold text-foreground">Choose a challenge</h2>
            <div className="flex flex-col gap-2">
              {QUESTION_CATEGORIES.map((category) => {
                const selected = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={selected}
                    disabled={!ready}
                    onClick={() => startCategory(category)}
                    className={`flex min-h-[58px] w-full items-center justify-between rounded-control border px-4 py-2 text-left transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80 disabled:opacity-50 ${
                      selected ? "border-primary bg-secondary" : "border-border bg-card"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[15px] font-medium ${selected ? "text-primary" : "text-foreground"}`}
                      >
                        {category}
                      </div>
                      <div className="mt-1 text-[13px] text-muted-foreground">
                        {categoryDetails[category]}
                      </div>
                    </div>
                    <span className="ml-3 shrink-0 text-[13px] font-semibold text-muted-foreground">
                      {questionCount} Qs
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      <ShareButton className="mt-5" variant="card" />

      <section className="mt-8 border-t border-border pt-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-foreground">Recent activity</h2>
          {totalCompleted > 0 ? (
            <span className="text-[13px] text-muted-foreground">
              {totalCompleted > HOME_RECENT_ACTIVITY_LIMIT
                ? `Latest ${HOME_RECENT_ACTIVITY_LIMIT} of ${totalCompleted}`
                : `${totalCompleted} ${totalCompleted === 1 ? "game" : "games"}`}
            </span>
          ) : null}
        </div>
        {recentActivity.length > 0 ? (
          <div className="mt-3">
            <CompletedHistoryList
              sessions={recentActivity}
              onSelectSession={onOpenSessionReview}
            />
            <button
              type="button"
              onClick={onOpenProgress}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center rounded-control border border-border bg-card px-4 text-[14px] font-semibold text-primary transition-colors hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80"
            >
              View All History{totalCompleted > HOME_RECENT_ACTIVITY_LIMIT ? ` (${totalCompleted})` : ""}
            </button>
          </div>
        ) : (
          <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
            Your completed challenges will appear here.
          </p>
        )}
      </section>

      {saveError ? (
        <div className="mt-6 rounded-control border border-destructive/40 bg-card p-4">
          <p className="text-[14px] leading-[20px] text-foreground">
            Progress could not be saved on this device.
          </p>
          <button
            type="button"
            onClick={retrySave}
            className="mt-2 flex min-h-[44px] items-center text-[15px] font-semibold text-primary"
          >
            Try again
          </button>
        </div>
      ) : null}

      {activeSession ? (
        <QuitChallengeDialog
          open={showQuitDialog}
          currentQuestion={activeCurrent}
          totalQuestions={activeTotal}
          category={activeSession.category}
          triggerRef={quitTriggerRef}
          onContinue={() => setShowQuitDialog(false)}
          onConfirmQuit={handleConfirmQuit}
        />
      ) : null}
    </main>
  );
}
