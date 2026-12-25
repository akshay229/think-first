export const APP_SHARE_TITLE = "Think First";
export const APP_SHARE_TAGLINE =
  "Think for yourself. Five questions. One fresh perspective.";

export type ShareResult =
  | { status: "shared"; url: string }
  | { status: "copied"; url: string }
  | { status: "cancelled"; url: string }
  | { status: "error"; url: string };

/**
 * Returns the configured public app URL (VITE_PUBLIC_APP_URL) when valid,
 * otherwise falls back to the current website origin.
 */
export function resolveShareUrl(
  configuredUrl?: string,
  origin?: string,
): string {
  const candidate = (configuredUrl ?? "").trim();
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
    } catch {
      // Fall through to current origin if configured URL is malformed.
    }
  }
  if (origin && origin.trim()) {
    return origin.trim();
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "";
}

export function getPublicShareUrl(): string {
  const envUrl =
    typeof import.meta !== "undefined"
      ? (import.meta.env?.VITE_PUBLIC_APP_URL as string | undefined)
      : undefined;
  return resolveShareUrl(envUrl);
}

async function copyTextFallback(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to legacy execCommand copy below.
    }
  }

  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

/**
 * Shares only public app metadata (title, tagline, URL) — never personal game progress.
 */
export async function shareThinkFirst(): Promise<ShareResult> {
  const url = getPublicShareUrl();
  const payload = {
    title: APP_SHARE_TITLE,
    text: APP_SHARE_TAGLINE,
    url,
  };

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      if (typeof navigator.canShare !== "function" || navigator.canShare(payload)) {
        await navigator.share(payload);
        return { status: "shared", url };
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return { status: "cancelled", url };
      }
      // Fall through to copy link fallback on non-cancel failures.
    }
  }

  const copied = await copyTextFallback(url);
  return copied ? { status: "copied", url } : { status: "error", url };
}
