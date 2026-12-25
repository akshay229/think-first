import { localQuestionProvider, type QuestionProvider } from "@/data/question-provider";
import type { GameData } from "@/lib/game";
import { sanitizeGameData } from "@/lib/storage";

export const BACKUP_FORMAT = "think-first-backup" as const;
export const BACKUP_VERSION = 1 as const;
export const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export type ProgressBackup = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: GameData;
};

export type BackupSummary = {
  exportedAt: string | null;
  totalGames: number;
  currentStreak: number;
  longestStreak: number;
  seenQuestions: number;
  hasActiveSession: boolean;
};

export type BackupParseResult =
  | { ok: true; data: GameData; summary: BackupSummary }
  | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function buildProgressBackup(
  data: GameData,
  now: Date = new Date(),
): ProgressBackup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data,
  };
}

export function serializeProgressBackup(
  data: GameData,
  now: Date = new Date(),
): string {
  return JSON.stringify(buildProgressBackup(data, now), null, 2);
}

export function buildBackupFilename(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `think-first-backup-${year}-${month}-${day}.json`;
}

export function downloadProgressBackup(data: GameData): string {
  const now = new Date();
  const filename = buildBackupFilename(now);
  const content = serializeProgressBackup(data, now);
  const blob = new Blob([content], { type: "application/json" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return filename;
}

export function parseAndValidateBackup(
  rawText: string,
  provider: QuestionProvider = localQuestionProvider,
): BackupParseResult {
  if (!rawText || !rawText.trim()) {
    return { ok: false, error: "This file is empty. Please choose a Think First backup file." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText) as unknown;
  } catch {
    return { ok: false, error: "This file is not valid JSON. Please choose a Think First backup file." };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: "Invalid backup format. Expected a Think First JSON backup object." };
  }

  if (parsed.format !== BACKUP_FORMAT) {
    return { ok: false, error: "This file is not a Think First progress backup." };
  }

  if (parsed.version !== BACKUP_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup version (${String(parsed.version ?? "unknown")}).`,
    };
  }

  const rawData = parsed.data;
  if (!isPlainObject(rawData)) {
    return { ok: false, error: "Backup file is missing its progress data." };
  }

  const hasRecognizableField =
    "recentSessions" in rawData ||
    "questionHistory" in rawData ||
    "activeSession" in rawData ||
    "settings" in rawData;

  if (!hasRecognizableField) {
    return { ok: false, error: "Backup file does not contain valid Think First progress fields." };
  }

  if ("recentSessions" in rawData && !Array.isArray(rawData.recentSessions)) {
    return { ok: false, error: "Backup game history is invalid and could not be imported." };
  }

  if (
    "questionHistory" in rawData &&
    rawData.questionHistory !== null &&
    !isPlainObject(rawData.questionHistory)
  ) {
    return { ok: false, error: "Backup question history is invalid and could not be imported." };
  }

  if (
    "settings" in rawData &&
    rawData.settings !== null &&
    !isPlainObject(rawData.settings)
  ) {
    return { ok: false, error: "Backup settings are invalid and could not be imported." };
  }

  const sanitized = sanitizeGameData(rawData, provider);

  // If the file listed completed games but none matched valid questions/structure, reject it.
  if (Array.isArray(rawData.recentSessions) && rawData.recentSessions.length > 0 && sanitized.recentSessions.length === 0) {
    return {
      ok: false,
      error: "None of the saved games in this backup could be validated.",
    };
  }

  const exportedAt =
    typeof parsed.exportedAt === "string" && Number.isFinite(Date.parse(parsed.exportedAt))
      ? parsed.exportedAt
      : null;

  return {
    ok: true,
    data: sanitized,
    summary: {
      exportedAt,
      totalGames: sanitized.totalGames,
      currentStreak: sanitized.currentStreak,
      longestStreak: sanitized.longestStreak,
      seenQuestions: Object.keys(sanitized.questionHistory).length,
      hasActiveSession: sanitized.activeSession !== null,
    },
  };
}
