import { useEffect, useMemo, useRef, useState } from "react";
import { QuitChallengeDialog } from "@/components/QuitChallengeDialog";
import { QUESTION_BY_ID } from "@/data/questions";
import { playAnswerCue, triggerVibration } from "@/lib/feedback";
import { getOrderedOptions, isChallengeLength } from "@/lib/game";
import { useGame } from "@/lib/game-context";

const letters = ["A", "B", "C", "D"];

export function PlayScreen({
  onLeave,
  onComplete,
  onMissingSession,
}: {
  onLeave: () => void;
  onComplete: (sessionId: string) => void;
  onMissingSession: () => void;
}) {
  const { data, ready, answerQuestion, advanceQuestion, quitSession } = useGame();
  const session = data.activeSession;
  const questionIds = session?.questionIds ?? [];
  const questions = useMemo(
    () =>
      questionIds
        .map((id) => QUESTION_BY_ID.get(id))
        .filter((item): item is NonNullable<typeof item> => item !== undefined),
    [questionIds],
  );
  const totalQuestions = questions.length;
  const question = questions[session?.currentIndex ?? 0];
  const selectedAnswer = session?.answers[session.currentIndex] ?? null;
  const locked = useRef(false);
  const [showQuitDialog, setShowQuitDialog] = useState(false);
  const leaveButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (ready && !session) onMissingSession();
  }, [ready, session, onMissingSession]);

  useEffect(() => {
    locked.current = selectedAnswer !== null;
  }, [selectedAnswer]);

  if (!ready || !session || !question || !isChallengeLength(totalQuestions)) {
    return <div className="min-h-screen bg-background" />;
  }

  const isLastQuestion = session.currentIndex === totalQuestions - 1;

  const handleAnswer = (answerIndex: number) => {
    if (locked.current || selectedAnswer !== null) return;
    locked.current = true;
    const accepted = answerQuestion(answerIndex);
    if (!accepted) {
      locked.current = false;
      return;
    }
    if (data.settings.vibrationEnabled) triggerVibration();
    if (data.settings.soundEnabled) playAnswerCue();
  };

  const handleNext = () => {
    const result = advanceQuestion();
    if (result.completed) {
      onComplete(session.id);
    }
  };

  const handleConfirmQuit = () => {
    setShowQuitDialog(false);
    quitSession();
    onLeave();
  };

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-[calc(16px+env(safe-area-inset-top))] pb-[calc(40px+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <button
          ref={leaveButtonRef}
          type="button"
          aria-label="Leave challenge"
          onClick={() => setShowQuitDialog(true)}
          className="flex min-h-[44px] min-w-[92px] items-center justify-center rounded-control bg-secondary px-3 text-[14px] font-medium text-secondary-foreground transition-opacity active:opacity-80"
        >
          Leave
        </button>
        <span className="text-[14px] font-medium text-muted-foreground">
          {session.currentIndex + 1} of {totalQuestions}
        </span>
      </div>

      {totalQuestions <= 10 ? (
        <div
          className={`mt-7 flex ${totalQuestions === 5 ? "gap-2" : "gap-1.5"}`}
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={totalQuestions}
          aria-valuenow={session.currentIndex + 1}
          aria-label={`Question ${session.currentIndex + 1} of ${totalQuestions}`}
        >
          {questions.map((_, index) => {
            const answered = session.answers[index] !== null;
            return (
              <div
                key={`${session.id}-step-${index}`}
                className={`h-[4px] flex-1 rounded-full transition-colors ${
                  index === session.currentIndex
                    ? "bg-primary"
                    : answered
                      ? "bg-primary/60"
                      : "bg-muted"
                }`}
              />
            );
          })}
        </div>
      ) : (
        <div
          className="mt-7 h-[6px] w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={totalQuestions}
          aria-valuenow={session.currentIndex + 1}
          aria-label={`Question ${session.currentIndex + 1} of ${totalQuestions}`}
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${((session.currentIndex + 1) / totalQuestions) * 100}%` }}
          />
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        <span className="flex-1 text-[13px] font-semibold tracking-[0.3px] text-primary">
          {question.category}
        </span>
        <span className="text-[13px] text-muted-foreground">{question.difficulty}</span>
      </div>

      <h1 className="mt-4 text-[26px] font-semibold leading-[34px] text-foreground">
        {question.prompt}
      </h1>

      <div className="mt-6 flex flex-col gap-3">
        {getOrderedOptions(question, session, session.currentIndex).map(
          ({ originalIndex, text: option }, displayIndex) => {
            const correct = selectedAnswer !== null && originalIndex === question.answerIndex;
            const incorrectSelection =
              selectedAnswer === originalIndex && selectedAnswer !== question.answerIndex;
            const selected = selectedAnswer === originalIndex;
            return (
              <button
                key={`${question.id}-${originalIndex}`}
                type="button"
                aria-pressed={selected}
                aria-label={`${letters[displayIndex]}. ${option}${
                  correct
                    ? ", correct answer"
                    : incorrectSelection
                      ? ", your answer, incorrect"
                      : ""
                }`}
                disabled={selectedAnswer !== null}
                onClick={() => handleAnswer(originalIndex)}
                className={`flex min-h-[64px] w-full items-center gap-3 rounded-control border px-4 py-3 text-left transition-colors active:opacity-80 disabled:opacity-100 ${
                  correct
                    ? "border-primary bg-secondary"
                    : incorrectSelection
                      ? "border-destructive/70 bg-card"
                      : "border-border bg-card hover:bg-secondary/40"
                }`}
              >
                <span
                  className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[14px] font-semibold ${
                    correct
                      ? "bg-primary text-primary-foreground"
                      : incorrectSelection
                        ? "bg-destructive text-destructive-foreground"
                        : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {letters[displayIndex]}
                </span>
                <span className="flex-1 text-[16px] leading-[23px] text-foreground">{option}</span>
                {correct ? (
                  <span className="ml-2 shrink-0 text-[12px] font-semibold text-primary">RIGHT</span>
                ) : null}
                {incorrectSelection ? (
                  <span className="ml-2 shrink-0 text-[12px] font-semibold text-destructive">
                    YOUR PICK
                  </span>
                ) : null}
              </button>
            );
          },
        )}
      </div>

      {selectedAnswer !== null ? (
        <div
          aria-live="polite"
          className={`mt-5 rounded-card border bg-card p-4 ${
            selectedAnswer === question.answerIndex ? "border-primary/50" : "border-destructive/40"
          }`}
        >
          <div
            className={`text-[17px] font-semibold ${
              selectedAnswer === question.answerIndex ? "text-primary" : "text-destructive"
            }`}
          >
            {selectedAnswer === question.answerIndex ? "That’s right" : "Not quite — here’s why"}
          </div>
          <p className="mt-2 text-[15px] leading-[22px] text-foreground">{question.explanation}</p>
          <div className="mt-4 border-t border-border pt-3">
            <div className="text-[13px] font-semibold text-primary">THINKING TAKEAWAY</div>
            <p className="mt-1 text-[14px] leading-[20px] text-muted-foreground">
              {question.takeaway}
            </p>
          </div>
        </div>
      ) : null}

      {selectedAnswer !== null ? (
        <button
          type="button"
          onClick={handleNext}
          className="mt-5 flex min-h-[54px] w-full items-center justify-center rounded-control bg-primary text-[16px] font-semibold text-primary-foreground transition-opacity active:opacity-80"
        >
          {isLastQuestion ? "See your score" : "Next question"}
        </button>
      ) : null}

      <QuitChallengeDialog
        open={showQuitDialog}
        currentQuestion={session.currentIndex + 1}
        totalQuestions={totalQuestions}
        category={session.category}
        triggerRef={leaveButtonRef}
        onContinue={() => setShowQuitDialog(false)}
        onConfirmQuit={handleConfirmQuit}
      />
    </main>
  );
}
