import { useState } from "react";
import { Toggle } from "@/components/Toggle";
import { useGame } from "@/lib/game-context";

export function SettingsScreen() {
  const { data, saveError, updateSettings, resetProgress, retrySave } = useGame();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-[calc(148px+env(safe-area-inset-bottom))]">
      <div className="text-[13px] font-semibold tracking-[1.4px] text-primary">MAKE IT YOURS</div>
      <h1 className="mt-2 text-[30px] font-semibold leading-[38px] text-foreground">Settings</h1>

      <section className="mt-7 border-b border-border pb-4">
        <h2 className="mb-2 text-[17px] font-semibold text-foreground">Feedback</h2>
        <Toggle
          label="Sound effects"
          detail="A quiet cue after you choose an answer"
          value={data.settings.soundEnabled}
          onChange={(soundEnabled) => updateSettings({ soundEnabled })}
        />
        <div className="mt-3">
          <Toggle
            label="Vibration"
            detail="A light touch when you answer"
            value={data.settings.vibrationEnabled}
            onChange={(vibrationEnabled) => updateSettings({ vibrationEnabled })}
          />
        </div>
      </section>

      <section className="mt-7 border-b border-border pb-5">
        <h2 className="text-[17px] font-semibold text-foreground">Progress</h2>
        <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
          Clear All Progress removes your completed game history, scores, streaks, and any
          unfinished challenge from this browser. Your sound and vibration choices stay as they are.
        </p>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="mt-3 flex min-h-[48px] items-center justify-center rounded-control border border-destructive/50 px-4 text-[15px] font-medium text-destructive transition-opacity active:opacity-80"
          >
            Clear All Progress
          </button>
        ) : (
          <div className="mt-4 rounded-control border border-destructive/50 bg-card p-4">
            <div className="text-[15px] font-semibold text-foreground">Clear all progress?</div>
            <p className="mt-1 text-[14px] leading-[20px] text-muted-foreground">
              This permanently removes your saved history, scores, streaks, and unfinished
              challenge from this browser. This cannot be undone.
            </p>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex min-h-[44px] min-w-[72px] items-center justify-center rounded-control bg-secondary px-4 text-[15px] font-medium text-secondary-foreground transition-opacity active:opacity-80"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={() => {
                  resetProgress();
                  setConfirmReset(false);
                }}
                className="flex min-h-[44px] min-w-[72px] items-center justify-center rounded-control bg-destructive px-4 text-[15px] font-semibold text-destructive-foreground transition-opacity active:opacity-80"
              >
                Clear All
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="mt-7">
        <h2 className="text-[17px] font-semibold text-foreground">About Think First</h2>
        <p className="mt-2 text-[14px] leading-[21px] text-muted-foreground">
          Think for yourself. A small daily space for science, logic and better questions.
        </p>
      </section>

      <section className="mt-6 rounded-control bg-card p-4">
        <h2 className="text-[15px] font-semibold text-foreground">Privacy &amp; local storage</h2>
        <div className="mt-2 flex flex-col gap-2.5 text-[14px] leading-[21px] text-muted-foreground">
          <p>
            Your game history, scores, streaks, and settings are stored locally in this browser on
            this device using localStorage.
          </p>
          <p>
            Think First works offline and does not transmit your answers or progress to external
            services. It does not use accounts, databases, analytics, tracking scripts, advertising
            cookies, or AI services.
          </p>
          <p>
            Because there is no login or authentication system, this app does not provide
            account-level privacy or separate users who share the same browser profile. Using a
            different browser or device will not automatically transfer your progress.
          </p>
        </div>
      </section>

      {saveError ? (
        <div className="mt-6 rounded-control border border-destructive/40 bg-card p-4">
          <p className="text-[14px] leading-[20px] text-foreground">
            Your latest change may not have been saved.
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
