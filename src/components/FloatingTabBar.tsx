import { BarChart3, Gamepad2, Settings } from "lucide-react";

export type TabRoute = "/" | "/progress" | "/settings";

const TABS: { path: TabRoute; title: string; Icon: typeof Gamepad2 }[] = [
  { path: "/", title: "Play", Icon: Gamepad2 },
  { path: "/progress", title: "Progress", Icon: BarChart3 },
  { path: "/settings", title: "Settings", Icon: Settings },
];

export const TAB_BAR_CLEARANCE = 62 + 16 * 2 + 48;

export function FloatingTabBar({
  activePath,
  onSelect,
}: {
  activePath: TabRoute;
  onSelect: (path: TabRoute) => void;
}) {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(108px+env(safe-area-inset-bottom))] bg-gradient-to-t from-background via-background/85 to-transparent"
      />
      <nav
        aria-label="Primary navigation"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-5 pb-[calc(16px+env(safe-area-inset-bottom))]"
      >
        <div
          role="tablist"
          aria-label="Primary navigation"
          className="pointer-events-auto flex h-[62px] items-center gap-0.5 rounded-full border border-border/80 bg-card/90 p-1 shadow-[0_8px_28px_rgba(0,0,0,0.22)] backdrop-blur-2xl backdrop-saturate-[1.8]"
        >
          {TABS.map(({ path, title, Icon }) => {
            const focused = activePath === path;
            return (
              <button
                key={path}
                type="button"
                role="tab"
                aria-selected={focused}
                aria-label={title}
                onClick={() => onSelect(path)}
                className={`flex h-full min-h-[44px] min-w-[76px] flex-col items-center justify-center gap-0.5 rounded-full px-3.5 transition-colors ${
                  focused
                    ? "bg-secondary text-primary"
                    : "bg-transparent text-foreground/85 hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                <Icon size={22} strokeWidth={2} />
                <span className="whitespace-nowrap text-[11px] font-semibold leading-tight">
                  {title}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
