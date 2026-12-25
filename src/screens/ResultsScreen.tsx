import { useEffect, useMemo } from "react";
import { QUESTION_BY_ID } from "@/data/questions";
import {
  formatActivityDate,
  formatActivityTime,
  getAccuracy,
  isChallengeLength,
  type ChallengeLength,
} from "@/lib/game";
import { useGame } from "@/lib/game-context";

function encouragement(accuracy: number): string {
  if (accuracy === 100) return "A clear run. Keep asking good questions.";
  if (accuracy >= 60) return "A thoughtful round. Every answer gave you something to test.";
  return "Curiosity counts. Take a look at the reasoning behind each answer.";
}

export function ResultsScreen({
  sessionId,
  onReview,
  onPlayAgain,
  onBackHome,
}: {
  sessionId: string;
  onReview: (sessionId: string) => void;
  onPlayAgain: () => void;
  onBackHome: () => void;
}) {
  const { data, ready, startSession } = useGame();
  const result = data.recentSessions.find((session) => session.id === sessionId);
  const questions = useMemo(
    () =>
      result?.questionIds
        .map((id) => QUESTION_BY_ID.get(id))
        .filter((item): item is NonNullable<typeof item> => item !== undefined) ?? [],
    [result],
  );
  const total = questions.length;
  const score = result?.score ?? 0;
  const accuracy = getAccuracy(score, total);

  useEffect(() => {
    if (ready && !result) onBackHome();
  }, [ready, result, onBackHome]);

  if (!result || !isChallengeLength(total)) {
    return <div className="min-h-dvh bg-background" />;
  }

  const handlePlayAgain = () => {
    if (startSession(result.category, total as ChallengeLength)) onPlayAgain();
  };

  return (
    <main className="mx-auto w-full max-w-[680px] px-[22px] pt-[calc(30px+env(safe-area-inset-top))] pb-[calc(40px+env(safe-area-inset-bottom))]">
      <div className="text-[13px] font-semibold tracking-[1.4px] text-primary">
        CHALLENGE COMPLETE
      </div>
      <h1 className="mt-5 text-[30px] font-semibold leading-[38px] text-foreground">
        Your thinking, in focus.
      </h1>

      <div className="mt-7 flex items-end gap-3">
        <span className="text-[62px] font-bold leading-[70px] text-primary">{score}</span>
        <span className="mb-2 text-[23px] font-medium text-muted-foreground">/ {total}</span>
      </div>
      <p className="mt-1 text-[17px] leading-[24px] text-foreground">{encouragement(accuracy)}</p>

      <div className="mt-6 flex items-stretch gap-2 rounded-card bg-card p-4">
        <div className="flex-1">
          <div className="text-[22px] font-semibold leading-[26px] text-foreground">
            {accuracy}%
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">round accuracy</div>
        </div>
        <div className="w-px bg-border" />
        <div className="flex-1 pl-4">
          <div className="text-[17px] font-semibold leading-[22px] text-foreground">
            {result.category}
          </div>
          <div className="mt-1 text-[13px] text-muted-foreground">
            {formatActivityDate(result.completedAt)} · {formatActivityTime(result.completedAt)}
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <button
          type="button"
          onClick={() => onReview(result.id)}
          className="flex min-h-[54px] w-full items-center justify-center rounded-control bg-primary text-[16px] font-semibold text-primary-foreground transition-opacity active:opacity-80"
        >
          Review answers
        </button>
        <button
          type="button"
          onClick={handlePlayAgain}
          className="flex min-h-[52px] w-full items-center justify-center rounded-control bg-secondary text-[16px] font-semibold text-secondary-foreground transition-opacity active:opacity-80"
        >
          Play again
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="flex min-h-[48px] w-full items-center justify-center rounded-control text-[15px] font-medium text-muted-foreground transition-colors hover:bg-card"
        >
          Back to challenges
        </button>
      </div>
    </main>
  );
}
