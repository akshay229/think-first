import { CompletedHistoryList } from "@/components/CompletedHistoryList";
import { QUESTION_CATEGORIES } from "@/data/questions";
import { getAccuracy, getRecentCompletedSessions } from "@/lib/game";
import { useGame } from "@/lib/game-context";

export function ProgressScreen({
  onOpenSessionReview,
}: {
  onOpenSessionReview: (sessionId: string) => void;
}) {
  const { data, stats } = useGame();
  const fullHistory = getRecentCompletedSessions(data.recentSessions);

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-[calc(148px+env(safe-area-inset-bottom))]">
      <div className="text-[13px] font-semibold tracking-[1.4px] text-primary">YOUR PRACTICE</div>
      <h1 className="mt-2 text-[30px] font-semibold leading-[38px] text-foreground">Progress</h1>
      <p className="mt-2 text-[15px] leading-[21px] text-muted-foreground">
        A record of completed challenges stored locally on this browser.
      </p>

      <section className="mt-7 grid grid-cols-2 gap-2">
        <div className="flex min-h-[86px] flex-col justify-center rounded-card bg-card px-4">
          <div className="text-[26px] font-semibold leading-[30px] text-foreground">
            {stats.currentStreak}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">
            {stats.currentStreak === 1 ? "current streak (day)" : "current streak (days)"}
          </div>
        </div>
        <div className="flex min-h-[86px] flex-col justify-center rounded-card bg-card px-4">
          <div className="text-[26px] font-semibold leading-[30px] text-foreground">
            {stats.longestStreak}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">
            {stats.longestStreak === 1 ? "longest streak (day)" : "longest streak (days)"}
          </div>
        </div>
        <div className="col-span-2 flex min-h-[76px] items-center justify-between rounded-card bg-card px-4">
          <div>
            <div className="text-[13px] text-muted-foreground">completed games</div>
            <div className="mt-0.5 text-[12px] text-muted-foreground/80">
              Multiple games on the same day count as one streak day
            </div>
          </div>
          <div className="text-[26px] font-semibold leading-[30px] text-primary">
            {stats.totalGames}
          </div>
        </div>
        <div className="flex min-h-[86px] flex-col justify-center rounded-card bg-card px-4">
          <div className="text-[26px] font-semibold leading-[30px] text-foreground">
            {stats.totalAnswered}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">questions answered</div>
        </div>
        <div className="flex min-h-[86px] flex-col justify-center rounded-card bg-card px-4">
          <div className="text-[26px] font-semibold leading-[30px] text-foreground">
            {stats.totalCorrect}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">correct answers</div>
        </div>
      </section>

      <section className="mt-7 flex items-end justify-between border-b border-border pb-4">
        <div>
          <div className="text-[13px] text-muted-foreground">overall accuracy</div>
          <div className="mt-1 text-[28px] font-semibold leading-[32px] text-foreground">
            {stats.totalGames > 0 ? `${stats.accuracy}%` : "—"}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[13px] text-muted-foreground">best score</div>
          <div className="mt-1 text-[22px] font-semibold leading-[26px] text-foreground">
            {stats.totalGames > 0 ? `${stats.bestScore}/${stats.bestScoreTotal}` : "—"}
          </div>
        </div>
      </section>

      <section className="mt-7">
        <h2 className="mb-3 text-[17px] font-semibold text-foreground">Accuracy by category</h2>
        <div className="flex flex-col gap-4">
          {QUESTION_CATEGORIES.map((category) => {
            const progress = stats.categoryProgress[category];
            const percent = getAccuracy(progress.correct, progress.answered);
            return (
              <div key={category}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex-1 text-[15px] text-foreground">{category}</span>
                  <span className="shrink-0 text-[13px] text-muted-foreground">
                    {progress.answered
                      ? `${percent}% · ${progress.correct}/${progress.answered}`
                      : "Not played"}
                  </span>
                </div>
                <div className="mt-2 h-[5px] overflow-hidden rounded-full bg-muted">
                  {progress.answered ? (
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-8 border-t border-border pt-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-semibold text-foreground">Completed history</h2>
          {fullHistory.length > 0 ? (
            <span className="text-[13px] text-muted-foreground">
              {fullHistory.length} {fullHistory.length === 1 ? "game" : "games"}
            </span>
          ) : null}
        </div>
        {fullHistory.length > 0 ? (
          <div className="mt-3">
            <CompletedHistoryList
              sessions={fullHistory}
              onSelectSession={onOpenSessionReview}
            />
          </div>
        ) : (
          <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
            Your completed challenges will appear here after your first finished round.
          </p>
        )}
      </section>
    </main>
  );
}
