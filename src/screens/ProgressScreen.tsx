import { QUESTION_CATEGORIES } from "@/data/questions";
import { getAccuracy, getVisibleStreak } from "@/lib/game";
import { useGame } from "@/lib/game-context";

export function ProgressScreen() {
  const { data } = useGame();
  const accuracy = getAccuracy(data.totalCorrect, data.totalAnswered);
  const currentStreak = getVisibleStreak(data);

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-5 pb-[114px]">
      <div className="text-[13px] font-semibold tracking-[1.4px] text-primary">YOUR PRACTICE</div>
      <h1 className="mt-2 text-[30px] font-semibold leading-[38px] text-foreground">Progress</h1>
      <p className="mt-2 text-[15px] leading-[21px] text-muted-foreground">
        A record of completed challenges, nothing more.
      </p>

      <section className="mt-7 grid grid-cols-2 gap-2">
        <div className="flex min-h-[86px] flex-col justify-center rounded-card bg-card px-4">
          <div className="text-[26px] font-semibold leading-[30px] text-foreground">
            {currentStreak}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">current streak</div>
        </div>
        <div className="flex min-h-[86px] flex-col justify-center rounded-card bg-card px-4">
          <div className="text-[26px] font-semibold leading-[30px] text-foreground">
            {data.longestStreak}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">longest streak</div>
        </div>
        <div className="flex min-h-[86px] flex-col justify-center rounded-card bg-card px-4">
          <div className="text-[26px] font-semibold leading-[30px] text-foreground">
            {data.totalAnswered}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">questions answered</div>
        </div>
        <div className="flex min-h-[86px] flex-col justify-center rounded-card bg-card px-4">
          <div className="text-[26px] font-semibold leading-[30px] text-foreground">
            {data.totalCorrect}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">correct answers</div>
        </div>
      </section>

      <section className="mt-7 flex items-end justify-between border-b border-border pb-4">
        <div>
          <div className="text-[13px] text-muted-foreground">overall accuracy</div>
          <div className="mt-1 text-[28px] font-semibold leading-[32px] text-foreground">
            {data.totalAnswered ? `${accuracy}%` : "—"}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[13px] text-muted-foreground">best score</div>
          <div className="mt-1 text-[22px] font-semibold leading-[26px] text-foreground">
            {data.totalAnswered ? `${data.bestScore}/5` : "—"}
          </div>
        </div>
      </section>

      <section className="mt-7">
        <h2 className="mb-3 text-[17px] font-semibold text-foreground">Accuracy by category</h2>
        <div className="flex flex-col gap-4">
          {QUESTION_CATEGORIES.map((category) => {
            const progress = data.categoryProgress[category];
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

      {data.totalAnswered === 0 ? (
        <p className="mt-6 text-[14px] leading-[20px] text-muted-foreground">
          Your statistics will appear here after your first completed challenge.
        </p>
      ) : null}
    </main>
  );
}
