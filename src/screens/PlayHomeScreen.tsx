import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { QUESTION_CATEGORIES, type PlayCategory } from "@/data/questions";
import { ShareButton } from "@/components/ShareButton";
import {
  CHALLENGE_LENGTH_META,
  CHALLENGE_LENGTHS,
  DEFAULT_CHALLENGE_LENGTH,
  formatActivityDate,
  formatActivityTime,
  getSessionQuestionCount,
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
}: {
  onOpenPlay: () => void;
  onOpenSessionReview: (sessionId: string) => void;
}) {
  const { data, stats, ready, saveError, startSession, retrySave } = useGame();
  const [selectedCategory, setSelectedCategory] = useState<PlayCategory>("Mixed Challenge");
  const [questionCount, setQuestionCount] = useState<ChallengeLength>(DEFAULT_CHALLENGE_LENGTH);

  const hasActiveSession = Boolean(data.activeSession);
  const activeCount = data.activeSession ? getSessionQuestionCount(data.activeSession) : null;

  const startOrResume = () => {
    if (!ready) return;
    if (data.activeSession) {
      onOpenPlay();
      return;
    }
    if (startSession(selectedCategory, questionCount)) onOpenPlay();
  };

  const startCategory = (category: PlayCategory) => {
    if (!ready || data.activeSession) return;
    setSelectedCategory(category);
    if (startSession(category, questionCount)) onOpenPlay();
  };

  const handleLengthKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!ready || hasActiveSession) return;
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
          {questionCount === 5 ? "Five" : questionCount} questions. One fresh perspective.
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
            const disabled = !ready || hasActiveSession;
            return (
              <button
                key={length}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                disabled={disabled}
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
        aria-label={
          hasActiveSession
            ? `Continue your saved ${activeCount ?? questionCount}-question challenge`
            : `Play ${selectedCategory}, ${questionCount} questions`
        }
        disabled={!ready}
        onClick={startOrResume}
        className="mt-5 flex min-h-[56px] w-full items-center justify-center rounded-control bg-primary px-5 text-[17px] font-semibold text-primary-foreground transition-opacity active:opacity-80 disabled:opacity-50"
      >
        {hasActiveSession
          ? "Continue challenge"
          : selectedCategory === "Mixed Challenge"
            ? `Play Mixed Challenge (${questionCount} Qs)`
            : `Play ${selectedCategory} (${questionCount} Qs)`}
      </button>

      <section className="mt-8">
        <h2 className="mb-3 text-[15px] font-semibold text-foreground">Choose a challenge</h2>
        <div className="flex flex-col gap-2">
          {QUESTION_CATEGORIES.map((category) => {
            const selected = selectedCategory === category;
            const disabled = !ready || hasActiveSession;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => startCategory(category)}
                className={`flex min-h-[58px] w-full items-center justify-between rounded-control border px-4 py-2 text-left transition-opacity active:opacity-80 disabled:opacity-50 ${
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
        {hasActiveSession ? (
          <p className="mt-3 text-[13px] leading-[19px] text-muted-foreground">
            Finish or quit your saved challenge before starting another.
          </p>
        ) : null}
      </section>

      <ShareButton className="mt-5" variant="card" />

      <section className="mt-8 border-t border-border pt-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-foreground">Recent activity</h2>
          {data.recentSessions.length > 0 ? (
            <span className="text-[13px] text-muted-foreground">
              {data.recentSessions.length} {data.recentSessions.length === 1 ? "game" : "games"}
            </span>
          ) : null}
        </div>
        {data.recentSessions.length > 0 ? (
          <div className="mt-3 flex flex-col gap-2">
            {data.recentSessions.map((session) => {
              const total = getSessionQuestionCount(session);
              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => onOpenSessionReview(session.id)}
                  aria-label={`View details for ${session.category}, scored ${session.score} out of ${total} on ${formatActivityDate(session.completedAt)} at ${formatActivityTime(session.completedAt)}`}
                  className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-control border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-secondary/50 active:opacity-80"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium text-foreground">
                      {session.category}
                    </div>
                    <div className="mt-1 text-[13px] text-muted-foreground">
                      {formatActivityDate(session.completedAt)} ·{" "}
                      {formatActivityTime(session.completedAt)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="text-[17px] font-semibold text-primary">
                      {session.score}/{total}
                    </span>
                    <ChevronRight size={18} className="text-muted-foreground" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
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
    </main>
  );
}
