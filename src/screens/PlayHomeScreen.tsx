import { useState } from "react";
import { QUESTION_CATEGORIES, type PlayCategory } from "@/data/questions";
import { getAccuracy, getVisibleStreak } from "@/lib/game";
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

export function PlayHomeScreen({ onOpenPlay }: { onOpenPlay: () => void }) {
  const { data, ready, saveError, startSession, retrySave } = useGame();
  const [selectedCategory, setSelectedCategory] = useState<PlayCategory>("Mixed Challenge");
  const currentStreak = getVisibleStreak(data);
  const accuracy = getAccuracy(data.totalCorrect, data.totalAnswered);
  const recent = data.recentSessions[0];

  const startOrResume = () => {
    if (!ready) return;
    if (data.activeSession) {
      onOpenPlay();
      return;
    }
    if (startSession(selectedCategory)) onOpenPlay();
  };

  const startCategory = (category: PlayCategory) => {
    if (!ready || data.activeSession) return;
    setSelectedCategory(category);
    if (startSession(category)) onOpenPlay();
  };

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-5 pb-[114px]">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[15px] font-semibold tracking-[1.4px] text-primary">THINK FIRST</span>
        <span className="text-[13px] text-muted-foreground">{formattedDate()}</span>
      </div>

      <section className="mt-8">
        <h1 className="text-[34px] font-semibold leading-[42px] text-foreground">
          Think for yourself.
        </h1>
        <p className="mt-2 text-[17px] leading-[23px] text-muted-foreground">
          Five questions. One fresh perspective.
        </p>
      </section>

      <section className="mt-7 flex gap-2">
        <div className="flex min-h-[74px] flex-1 flex-col justify-center rounded-card bg-card px-3">
          <div className="text-[22px] font-semibold leading-[26px] text-foreground">
            {currentStreak}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">day streak</div>
        </div>
        <div className="flex min-h-[74px] flex-1 flex-col justify-center rounded-card bg-card px-3">
          <div className="text-[22px] font-semibold leading-[26px] text-foreground">
            {data.totalAnswered ? `${data.bestScore}/5` : "—"}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">best score</div>
        </div>
        <div className="flex min-h-[74px] flex-1 flex-col justify-center rounded-card bg-card px-3">
          <div className="text-[22px] font-semibold leading-[26px] text-foreground">
            {data.totalAnswered ? `${accuracy}%` : "—"}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">accuracy</div>
        </div>
      </section>

      <button
        type="button"
        aria-label={
          data.activeSession ? "Continue your saved challenge" : `Play ${selectedCategory}`
        }
        disabled={!ready}
        onClick={startOrResume}
        className="mt-7 flex min-h-[56px] w-full items-center justify-center rounded-control bg-primary px-5 text-[17px] font-semibold text-primary-foreground transition-opacity active:opacity-80 disabled:opacity-50"
      >
        {data.activeSession
          ? "Continue challenge"
          : selectedCategory === "Mixed Challenge"
            ? "Play Mixed Challenge"
            : `Play ${selectedCategory}`}
      </button>

      <section className="mt-8">
        <h2 className="mb-3 text-[15px] font-semibold text-foreground">Choose a challenge</h2>
        <div className="flex flex-col gap-2">
          {QUESTION_CATEGORIES.map((category) => {
            const selected = selectedCategory === category;
            const disabled = !ready || Boolean(data.activeSession);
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
                  5 Qs
                </span>
              </button>
            );
          })}
        </div>
        {data.activeSession ? (
          <p className="mt-3 text-[13px] leading-[19px] text-muted-foreground">
            Finish your saved challenge before starting another.
          </p>
        ) : null}
      </section>

      <section className="mt-8 border-t border-border pt-5">
        <h2 className="text-[15px] font-semibold text-foreground">Recent activity</h2>
        {recent ? (
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] text-foreground">{recent.category}</div>
              <div className="mt-1 text-[13px] text-muted-foreground">
                {new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(
                  new Date(recent.completedAt),
                )}
              </div>
            </div>
            <span className="text-[17px] font-semibold text-primary">{recent.score}/5</span>
          </div>
        ) : (
          <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
            Your first completed challenge will appear here.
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
