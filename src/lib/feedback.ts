let answerAudio: HTMLAudioElement | null = null;

function getAnswerAudio(): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  if (!answerAudio) {
    answerAudio = new Audio("/think-first-answer-cue.mp3");
    answerAudio.preload = "auto";
  }
  return answerAudio;
}

export function playAnswerCue(): void {
  const audio = getAnswerAudio();
  if (!audio) return;
  try {
    audio.pause();
    audio.currentTime = 0;
    void audio.play().catch(() => undefined);
  } catch {
    // Ignore autoplay or media errors silently.
  }
}

export function triggerVibration(): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(15);
    } catch {
      // Ignore unsupported vibration errors silently.
    }
  }
}
