import { Check, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { shareThinkFirst } from "@/lib/share";

export function ShareButton({
  className = "",
  variant = "card",
}: {
  className?: string;
  variant?: "card" | "inline";
}) {
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const showFeedback = (kind: "success" | "error", message: string) => {
    setFeedback({ kind, message });
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleShare = async () => {
    if (pending) return;
    setPending(true);
    try {
      const result = await shareThinkFirst();
      if (result.status === "copied") {
        showFeedback("success", "Link copied! Ready to share Think First.");
      } else if (result.status === "shared") {
        showFeedback("success", "Thanks for sharing Think First!");
      } else if (result.status === "error") {
        showFeedback(
          "error",
          result.url
            ? `Could not copy automatically. Share this link: ${result.url}`
            : "Could not share or copy the link in this browser.",
        );
      }
    } finally {
      setPending(false);
    }
  };

  const copied = feedback?.kind === "success";

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => void handleShare()}
        disabled={pending}
        aria-label="Share Think First with friends (does not share personal progress)"
        className={`flex min-h-[48px] items-center justify-center gap-2 rounded-control border border-border px-4 text-[15px] font-medium transition-colors active:opacity-80 disabled:opacity-60 ${
          variant === "card"
            ? "w-full bg-secondary text-secondary-foreground hover:border-primary/60"
            : "bg-secondary text-secondary-foreground hover:border-primary/60"
        }`}
      >
        {copied ? (
          <Check size={18} className="shrink-0 text-primary" aria-hidden="true" />
        ) : (
          <Share2 size={18} className="shrink-0 text-primary" aria-hidden="true" />
        )}
        <span>Share Think First</span>
      </button>
      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className={`mt-2 text-[13px] leading-[19px] ${
            feedback.kind === "error" ? "text-destructive" : "text-primary"
          }`}
        >
          {feedback.message}
        </p>
      ) : null}
    </div>
  );
}
