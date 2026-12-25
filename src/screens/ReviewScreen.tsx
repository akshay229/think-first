import { useEffect, useMemo } from "react";
import { QUESTION_BY_ID } from "@/data/questions";
import { useGame } from "@/lib/game-context";

const letters = ["A", "B", "C", "D"];

export function ReviewScreen({
  sessionId,
  onBackToScore,
  onBackHome,
}: {
  sessionId: string;
  onBackToScore: (sessionId: string) => void;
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

  useEffect(() => {
    if (ready && !session) onBackHome();
  }, [ready, session, onBackHome]);

  if (!session || questions.length !== 5) {
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-4 pb-10">
      <button
        type="button"
        aria-label="Back to your score"
        onClick={() => onBackToScore(session.id)}
        className="flex min-h-[44px] items-center justify-center rounded-control bg-secondary px-4 text-[14px] font-medium text-secondary-foreground transition-opacity active:opacity-80"
      >
        Your score · {session.score}/5
      </button>

      <h1 className="mt-6 text-[27px] font-semibold leading-[35px] text-foreground">
        Review answers
      </h1>
      <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">{session.category}</p>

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
                  {correct ? "CORRECT" : "REVISIT"}
                </span>
              </div>
              <h2 className="mt-2 text-[17px] font-semibold leading-[24px] text-foreground">
                {question.prompt}
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {question.options.map((option, optionIndex) => {
                  const isCorrect = optionIndex === question.answerIndex;
                  const isPlayerChoice = optionIndex === playerAnswer;
                  return (
                    <div
                      key={`${question.id}-review-${optionIndex}`}
                      className={`flex min-h-[46px] items-center gap-2 rounded-control px-3 py-2 ${
                        isCorrect ? "bg-secondary" : isPlayerChoice ? "bg-card" : ""
                      }`}
                    >
                      <span
                        className={`w-6 shrink-0 text-[13px] font-semibold ${
                          isCorrect ? "text-primary" : "text-muted-foreground"
                        }`}
                      >
                        {letters[optionIndex]}
                      </span>
                      <span className="flex-1 text-[14px] leading-[20px] text-foreground">
                        {option}
                      </span>
                      {isCorrect ? (
                        <span className="shrink-0 text-[11px] font-semibold text-primary">
                          RIGHT
                        </span>
                      ) : null}
                      {isPlayerChoice && !isCorrect ? (
                        <span className="shrink-0 text-[11px] font-semibold text-destructive">
                          YOUR PICK
                        </span>
                      ) : null}
                    </div>
                  );
                })}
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
