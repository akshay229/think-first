import { useEffect, useRef, type RefObject } from "react";

export function QuitChallengeDialog({
  open,
  currentQuestion,
  totalQuestions,
  category,
  triggerRef,
  onContinue,
  onConfirmQuit,
}: {
  open: boolean;
  currentQuestion: number;
  totalQuestions: number;
  category?: string;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  onContinue: () => void;
  onConfirmQuit: () => void;
}) {
  const continueButtonRef = useRef<HTMLButtonElement | null>(null);
  const quitButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    continueButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onContinue();
        triggerRef?.current?.focus();
      } else if (event.key === "Tab") {
        const focusable = [continueButtonRef.current, quitButtonRef.current].filter(
          (el): el is HTMLButtonElement => el !== null,
        );
        if (focusable.length < 2) return;
        const active = document.activeElement;
        if (event.shiftKey && active === focusable[0]) {
          event.preventDefault();
          focusable[1].focus();
        } else if (!event.shiftKey && active === focusable[1]) {
          event.preventDefault();
          focusable[0].focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onContinue, triggerRef]);

  if (!open) return null;

  const handleClose = () => {
    onContinue();
    triggerRef?.current?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-5"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quit-dialog-title"
        aria-describedby="quit-dialog-description"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-[400px] rounded-card border border-border bg-card p-6 shadow-lg"
      >
        <h2 id="quit-dialog-title" className="text-[20px] font-semibold text-foreground">
          Quit this challenge?
        </h2>
        <p className="mt-2 text-[15px] font-medium text-primary">
          {category ? `${category} · ` : ""}Question {currentQuestion} of {totalQuestions}
        </p>
        <p
          id="quit-dialog-description"
          className="mt-2 text-[14px] leading-[21px] text-muted-foreground"
        >
          Quitting clears this active challenge and your partial score. It will not count as
          completed or update your stats, accuracy, best score, or streak. Questions you have
          already seen stay in your question history.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            ref={continueButtonRef}
            type="button"
            onClick={handleClose}
            className="flex min-h-[50px] w-full items-center justify-center rounded-control bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition-opacity active:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Continue Challenge
          </button>
          <button
            ref={quitButtonRef}
            type="button"
            onClick={onConfirmQuit}
            className="flex min-h-[48px] w-full items-center justify-center rounded-control border border-destructive/40 bg-transparent px-4 text-[15px] font-semibold text-destructive transition-colors hover:bg-destructive/10 active:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive"
          >
            Quit Challenge
          </button>
        </div>
      </div>
    </div>
  );
}
