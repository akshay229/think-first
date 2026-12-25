import { useEffect, useMemo } from "react";
import { QUESTION_BY_ID } from "@/data/questions";
import {
  formatActivityDate,
  formatActivityTime,
  getAccuracy,
  getOrderedOptions,
  isChallengeLength,
} from "@/lib/game";
import { useGame } from "@/lib/game-context";

const letters = ["A", "B", "C", "D"];

export function ReviewScreen({
  sessionId,
  backLabel,
  onBack,
  onBackHome,
}: {
  sessionId: string;
  backLabel: string;
  onBack: () => void;
  onBackHome: () => void;
}) {
  const { data, ready } = useGame();
  const session = data.recentSessions.find((item) => item.id === sessionId);
  const questions = useMemo(
    () =>
      session?.questionIds
        .map((id) => QUESTION_BY_ID.get(id))
        .filter((item): item is NonNullable<typeof item> => item !== undefined) ?? [],
    [session],
  );
  const total = questions.length;

  useEffect(() => {
    if (ready && !session) onBackHome();
  }, [ready, session, onBackHome]);

  if (!session || !isChallengeLength(total)) {
    return <div className="min-h-dvh bg-background" />;
  }

  const roundAccuracy = getAccuracy(session.score, total);

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-[calc(16px+env(safe-area-inset-top))] pb-[calc(40px+env(safe-area-inset-bottom))]">
      <button
        type="button"
        aria-label={backLabel}
        onClick={onBack}
        className="flex min-h-[44px] items-center justify-center rounded-control bg-secondary px-4 text-[14px] font-medium text-secondary-foreground transition-opacity active:opacity-80"
      >
        ← {backLabel}
      </button>

      <h1 className="mt-6 text-[27px] font-semibold leading-[35px] text-foreground">
        {session.category}
      </h1>
      <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
        {formatActivityDate(session.completedAt)} · {formatActivityTime(session.completedAt)}
      </p>

      <div className="mt-5 flex items-stretch gap-2 rounded-card bg-card p-4">
        <div className="flex-1">
          <div className="text-[28px] font-bold leading-[32px] text-primary">
            {session.score}
            <span className="ml-1 text-[18px] font-medium text-muted-foreground">/ {total}</span>
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">final score</div>
        </div>
        <div className="w-px bg-border" />
        <div className="flex-1 pl-4">
          <div className="text-[22px] font-semibold leading-[32px] text-foreground">
            {roundAccuracy}%
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">round accuracy</div>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-7">
        {questions.map((question, index) => {
          const playerAnswer = session.answers[index];
          const correct = playerAnswer === question.answerIndex;
          return (
            <article key={question.id} className="border-t border-border pt-5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex-1 text-[12px] font-semibold tracking-[0.4px] text-primary">
                  QUESTION {index + 1} · {question.category.toUpperCase()}
                </span>
                <span
                  className={`shrink-0 text-[12px] font-semibold ${
                    correct ? "text-primary" : "text-destructive"
                  }`}
                >
                  {correct ? "CORRECT" : "INCORRECT"}
                </span>
              </div>
              <h2 className="mt-2 text-[17px] font-semibold leading-[24px] text-foreground">
                {question.prompt}
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {getOrderedOptions(question, session, index).map(
                  ({ originalIndex, text: option }, displayIndex) => {
                    const isCorrect = originalIndex === question.answerIndex;
                    const isPlayerChoice = originalIndex === playerAnswer;
                    return (
                      <div
                        key={`${question.id}-review-${originalIndex}`}
                        className={`flex min-h-[46px] items-center gap-2 rounded-control px-3 py-2 ${
                          isCorrect
                            ? "border border-primary/50 bg-secondary"
                            : isPlayerChoice
                              ? "border border-destructive/50 bg-card"
                              : ""
                        }`}
                      >
                        <span
                          className={`w-6 shrink-0 text-[13px] font-semibold ${
                            isCorrect
                              ? "text-primary"
                              : isPlayerChoice
                                ? "text-destructive"
                                : "text-muted-foreground"
                          }`}
                        >
                          {letters[displayIndex]}
                        </span>
                        <span className="flex-1 text-[14px] leading-[20px] text-foreground">
                          {option}
                        </span>
                        {isCorrect ? (
                          <span className="shrink-0 text-[11px] font-semibold text-primary">
                            {isPlayerChoice ? "YOUR PICK · RIGHT" : "RIGHT ANSWER"}
                          </span>
                        ) : isPlayerChoice ? (
                          <span className="shrink-0 text-[11px] font-semibold text-destructive">
                            YOUR PICK
                          </span>
                        ) : null}
                      </div>
                    );
                  },
                )}
              </div>
              <p className="mt-3 text-[14px] leading-[21px] text-muted-foreground">
                {question.explanation}
              </p>
              <div className="mt-3 rounded-control bg-card p-3">
                <div className="text-[12px] font-semibold text-primary">THINKING TAKEAWAY</div>
                <p className="mt-1 text-[14px] leading-[20px] text-foreground">
                  {question.takeaway}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onBackHome}
        className="mt-8 flex min-h-[52px] w-full items-center justify-center rounded-control bg-primary text-[16px] font-semibold text-primary-foreground transition-opacity active:opacity-80"
      >
        Back to challenges
      </button>
    </main>
  );
}
