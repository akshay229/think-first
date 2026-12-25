import { ChevronRight } from "lucide-react";
import {
  formatActivityDate,
  formatActivityTime,
  getChallengeLengthLabel,
  getSessionQuestionCount,
  type CompletedSession,
} from "@/lib/game";

export function CompletedHistoryList({
  sessions,
  onSelectSession,
}: {
  sessions: readonly CompletedSession[];
  onSelectSession: (sessionId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {sessions.map((session) => {
        const total = getSessionQuestionCount(session);
        const lengthLabel = getChallengeLengthLabel(total);
        const dateText = formatActivityDate(session.completedAt);
        const timeText = formatActivityTime(session.completedAt);
        return (
          <button
            key={session.id}
            type="button"
            onClick={() => onSelectSession(session.id)}
            aria-label={`View details for ${session.category}, ${lengthLabel} ${total} questions, scored ${session.score} out of ${total} on ${dateText} at ${timeText}`}
            className="flex min-h-[68px] w-full items-center justify-between gap-3 rounded-control border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium text-foreground">
                {session.category}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] text-muted-foreground">
                <span className="font-medium text-foreground/80">
                  {lengthLabel} · {total} Qs
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {dateText} · {timeText}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="text-[17px] font-semibold text-primary">
                {session.score}/{total}
              </span>
              <ChevronRight size={18} className="text-muted-foreground" aria-hidden="true" />
            </div>
          </button>
        );
      })}
    </div>
  );
}
