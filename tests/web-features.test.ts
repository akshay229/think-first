import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  buildBackupFilename,
  parseAndValidateBackup,
  serializeProgressBackup,
} from "@/lib/backup";
import {
  completeSessionData,
  createDefaultGameData,
  getSessionQuestions,
  makeSession,
} from "@/lib/game";
import { resolveShareUrl } from "@/lib/share";
import { isThemePreference, resolveTheme } from "@/lib/theme";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS ${passed}: ${name}`);
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// 1. Theme resolution and validation
check("Theme preference validation and resolution handle light, dark, and system", () => {
  assert.equal(isThemePreference("light"), true);
  assert.equal(isThemePreference("dark"), true);
  assert.equal(isThemePreference("system"), true);
  assert.equal(isThemePreference("sepia"), false);
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
});

// 2. Share URL resolution
check("Share URL prefers valid configured URL and falls back to origin", () => {
  assert.equal(
    resolveShareUrl("https://thinkfirst.example.com", "http://localhost:3000"),
    "https://thinkfirst.example.com/",
  );
  assert.equal(
    resolveShareUrl("not-a-valid-url", "https://preview.example.com"),
    "https://preview.example.com",
  );
  assert.equal(
    resolveShareUrl("javascript:alert(1)", "https://preview.example.com"),
    "https://preview.example.com",
  );
  assert.equal(resolveShareUrl("", "https://preview.example.com"), "https://preview.example.com");
});

// 3. Export & Import versioned JSON backup roundtrip
check("Exported backup round-trips history, streaks, optionOrders, and settings", () => {
  let state = createDefaultGameData();
  state = { ...state, settings: { soundEnabled: true, vibrationEnabled: true } };
  const s1 = makeSession("Mixed Challenge", [], seededRandom(11))!;
  const q1 = getSessionQuestions(s1);
  const completed1 = {
    ...s1,
    answers: q1.map((q) => q.answerIndex),
    currentIndex: 4,
  };
  state = completeSessionData(state, completed1, "2026-12-25", "2026-12-25T10:00:00.000Z")!;

  const filename = buildBackupFilename(new Date(2026, 11, 25));
  assert.equal(filename, "think-first-backup-2026-12-25.json");

  const raw = serializeProgressBackup(state, new Date("2026-12-25T12:00:00.000Z"));
  const parsedRaw = JSON.parse(raw);
  assert.equal(parsedRaw.format, BACKUP_FORMAT);
  assert.equal(parsedRaw.version, BACKUP_VERSION);

  const imported = parseAndValidateBackup(raw);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.summary.totalGames, 1);
    assert.equal(imported.summary.seenQuestions, 5);
    assert.equal(imported.data.recentSessions.length, 1);
    assert.deepEqual(imported.data.recentSessions[0].optionOrders, s1.optionOrders);
    assert.equal(imported.data.settings.soundEnabled, true);
    assert.equal(imported.data.settings.vibrationEnabled, true);
    assert.equal(imported.data.totalCorrect, 5);
  }
});

// 4. Import validation rejects invalid backups cleanly
check("Import rejects empty, malformed, wrong-format, wrong-version, and corrupted backups", () => {
  assert.equal(parseAndValidateBackup("").ok, false);
  assert.equal(parseAndValidateBackup("{bad json").ok, false);
  assert.equal(parseAndValidateBackup("[]").ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ format: "other", version: 1, data: {} })).ok, false);
  assert.equal(
    parseAndValidateBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 99, data: { recentSessions: [] } })).ok,
    false,
  );
  assert.equal(
    parseAndValidateBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, data: {} })).ok,
    false,
  );
  assert.equal(
    parseAndValidateBackup(
      JSON.stringify({ format: BACKUP_FORMAT, version: 1, data: { recentSessions: "nope" } }),
    ).ok,
    false,
  );
  assert.equal(
    parseAndValidateBackup(
      JSON.stringify({
        format: BACKUP_FORMAT,
        version: 1,
        data: { recentSessions: [{ id: "bad", category: "Fake", questionIds: [], answers: [] }] },
      }),
    ).ok,
    false,
  );
});

// 5. Web app manifest completeness, icons exist, and no unverified offline claims
check("Web app manifest is valid with 192/512 any & maskable icons and honest copy", () => {
  const manifestPath = path.resolve(process.cwd(), "public/manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.id, "/");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.name && manifest.short_name);
  assert.ok(manifest.short_name.length <= 12, "short_name must be <= 12 chars");
  assert.ok(manifest.theme_color && manifest.background_color);
  assert.equal(/offline/i.test(manifest.description), false, "Manifest must not claim offline support");

  const has192Any = manifest.icons.some((i: { sizes: string; purpose: string }) => i.sizes === "192x192" && i.purpose === "any");
  const has512Any = manifest.icons.some((i: { sizes: string; purpose: string }) => i.sizes === "512x512" && i.purpose === "any");
  const has512Mask = manifest.icons.some((i: { sizes: string; purpose: string }) => i.sizes === "512x512" && i.purpose === "maskable");
  assert.equal(has192Any, true);
  assert.equal(has512Any, true);
  assert.equal(has512Mask, true);

  for (const icon of manifest.icons) {
    const file = path.resolve(process.cwd(), "public", icon.src.replace(/^\//, ""));
    assert.equal(fs.existsSync(file), true, `Missing icon file ${icon.src}`);
  }
  assert.equal(fs.existsSync(path.resolve(process.cwd(), "public/apple-touch-icon.png")), true);

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
  assert.equal(/offline/i.test(indexHtml), false, "index.html must not claim offline support");
});

console.log(`\nALL ${passed}/5 WEB FEATURE CHECKS PASSED`);
