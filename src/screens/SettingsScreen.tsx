import { Download, Monitor, Moon, Smartphone, Sun, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { ShareButton } from "@/components/ShareButton";
import { Toggle } from "@/components/Toggle";
import {
  downloadProgressBackup,
  MAX_BACKUP_FILE_BYTES,
  parseAndValidateBackup,
  type BackupSummary,
} from "@/lib/backup";
import { formatActivityDate, type GameData } from "@/lib/game";
import { useGame } from "@/lib/game-context";
import type { ThemePreference } from "@/lib/theme";
import { usePWAInstall } from "@/lib/use-pwa-install";

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  Icon: typeof Sun;
}> = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

export function SettingsScreen({
  themePreference,
  onChangeTheme,
}: {
  themePreference: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
}) {
  const { data, saveError, updateSettings, importProgressData, resetProgress, retrySave } =
    useGame();
  const { canInstall, install } = usePWAInstall();
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    data: GameData;
    summary: BackupSummary;
  } | null>(null);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    try {
      const filename = downloadProgressBackup(data);
      setBackupMessage({
        kind: "success",
        text: `Backup saved as ${filename}. Keep it safe to restore your progress later.`,
      });
    } catch {
      setBackupMessage({
        kind: "error",
        text: "Could not create a backup file in this browser.",
      });
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input immediately so picking the same file again still triggers onChange.
    event.target.value = "";
    if (!file) return;

    setBackupMessage(null);
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setPendingImport(null);
      setBackupMessage({
        kind: "error",
        text: "This file is too large to be a Think First backup (limit: 5 MB).",
      });
      return;
    }

    try {
      const text = await file.text();
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        setPendingImport(null);
        setBackupMessage({ kind: "error", text: result.error });
        return;
      }
      setConfirmReset(false);
      setPendingImport({ data: result.data, summary: result.summary });
    } catch {
      setPendingImport(null);
      setBackupMessage({
        kind: "error",
        text: "Could not read that file. Please try another JSON backup.",
      });
    }
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    importProgressData(pendingImport.data);
    setBackupMessage({
      kind: "success",
      text: `Imported ${pendingImport.summary.totalGames} ${
        pendingImport.summary.totalGames === 1 ? "game" : "games"
      } successfully.`,
    });
    setPendingImport(null);
  };

  const handleInstall = async () => {
    setInstallFeedback(null);
    try {
      const accepted = await install();
      if (accepted) {
        setInstallFeedback("Think First is being added to your device.");
      }
    } catch {
      setInstallFeedback("Install prompt could not be opened in this browser.");
    }
  };

  return (
    <main className="mx-auto w-full max-w-[700px] px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-[calc(148px+env(safe-area-inset-bottom))]">
      <div className="text-[13px] font-semibold tracking-[1.4px] text-primary">MAKE IT YOURS</div>
      <h1 className="mt-2 text-[30px] font-semibold leading-[38px] text-foreground">Settings</h1>

      <section className="mt-7 border-b border-border pb-5">
        <h2 className="text-[17px] font-semibold text-foreground">Appearance</h2>
        <p className="mt-1 text-[14px] leading-[20px] text-muted-foreground">
          Choose light, dark, or match your device setting.
        </p>
        <div
          role="radiogroup"
          aria-label="Appearance theme"
          className="mt-3 grid grid-cols-3 gap-2"
        >
          {THEME_OPTIONS.map(({ value, label, Icon }) => {
            const active = themePreference === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeTheme(value)}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-control border px-3 text-[14px] font-medium transition-colors active:opacity-80 ${
                  active
                    ? "border-primary bg-secondary text-primary"
                    : "border-border bg-card text-foreground hover:bg-secondary/50"
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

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

      {canInstall ? (
        <section className="mt-7 border-b border-border pb-5">
          <h2 className="text-[17px] font-semibold text-foreground">Install app</h2>
          <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
            Add Think First to your home screen or desktop for quicker access.
          </p>
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="mt-3 flex min-h-[48px] items-center justify-center gap-2 rounded-control bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition-opacity active:opacity-80"
          >
            <Smartphone size={18} aria-hidden="true" />
            <span>Install App</span>
          </button>
          {installFeedback ? (
            <p role="status" aria-live="polite" className="mt-2 text-[13px] text-primary">
              {installFeedback}
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="mt-7 border-b border-border pb-5">
        <h2 className="text-[17px] font-semibold text-foreground">Share</h2>
        <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
          Invite a friend to try Think First. Only the app title, tagline, and link are shared—never
          your personal progress.
        </p>
        <ShareButton className="mt-3" variant="card" />
      </section>

      <section className="mt-7 border-b border-border pb-5">
        <h2 className="text-[17px] font-semibold text-foreground">Backup &amp; restore</h2>
        <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
          Export your progress as a JSON file to keep a personal backup or move it to another
          browser. Importing replaces your current progress on this device.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-[15px] font-medium text-foreground transition-colors hover:bg-secondary/50 active:opacity-80"
          >
            <Download size={18} className="shrink-0 text-primary" aria-hidden="true" />
            <span>Export Progress</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-[15px] font-medium text-foreground transition-colors hover:bg-secondary/50 active:opacity-80"
          >
            <Upload size={18} className="shrink-0 text-primary" aria-hidden="true" />
            <span>Import Progress</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            aria-label="Choose a Think First JSON backup file to import"
            onChange={(event) => void handleFileChange(event)}
            className="sr-only"
          />
        </div>

        {pendingImport ? (
          <div
            role="region"
            aria-label="Confirm progress import"
            className="mt-4 rounded-control border border-primary/50 bg-card p-4"
          >
            <div className="text-[15px] font-semibold text-foreground">
              Replace existing progress?
            </div>
            <p className="mt-1 text-[14px] leading-[20px] text-muted-foreground">
              This will replace your current history, scores, streaks, and settings on this device
              with the backup below.
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 rounded-control bg-muted p-3 text-[13px]">
              <div>
                <dt className="text-muted-foreground">Completed games</dt>
                <dd className="font-semibold text-foreground">{pendingImport.summary.totalGames}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Questions seen</dt>
                <dd className="font-semibold text-foreground">
                  {pendingImport.summary.seenQuestions}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Longest streak</dt>
                <dd className="font-semibold text-foreground">
                  {pendingImport.summary.longestStreak}{" "}
                  {pendingImport.summary.longestStreak === 1 ? "day" : "days"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Saved backup date</dt>
                <dd className="font-semibold text-foreground">
                  {pendingImport.summary.exportedAt
                    ? formatActivityDate(pendingImport.summary.exportedAt)
                    : "Not specified"}
                </dd>
              </div>
            </dl>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="flex min-h-[44px] min-w-[84px] items-center justify-center rounded-control bg-secondary px-4 text-[15px] font-medium text-secondary-foreground transition-opacity active:opacity-80"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="flex min-h-[44px] min-w-[120px] items-center justify-center rounded-control bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition-opacity active:opacity-80"
              >
                Replace Progress
              </button>
            </div>
          </div>
        ) : null}

        {backupMessage ? (
          <p
            role="status"
            aria-live="polite"
            className={`mt-3 text-[13px] leading-[19px] ${
              backupMessage.kind === "error" ? "text-destructive" : "text-primary"
            }`}
          >
            {backupMessage.text}
          </p>
        ) : null}
      </section>

      <section className="mt-7 border-b border-border pb-5">
        <h2 className="text-[17px] font-semibold text-foreground">Progress</h2>
        <p className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
          Clear All Progress removes your completed game history, scores, streaks, and any
          unfinished challenge from this browser. Your sound, vibration, and appearance choices stay
          as they are.
        </p>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => {
              setPendingImport(null);
              setConfirmReset(true);
            }}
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
            Your game history, scores, streaks, question history, and preferences stay on this
            device in your browser&apos;s localStorage unless you choose to export a backup file.
          </p>
          <p>
            Think First does not transmit your answers or progress to external services. It does not
            use accounts, databases, analytics, tracking scripts, advertising cookies, or AI
            services.
          </p>
          <p>
            Because there is no login or authentication system, this app does not provide
            account-level privacy or separate users who share the same browser profile. To move
            your progress to another browser or device, use Export Progress and Import Progress.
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
