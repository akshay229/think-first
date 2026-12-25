import { useCallback, useEffect, useState } from "react";
import { FloatingTabBar, type TabRoute } from "@/components/FloatingTabBar";
import { GameProvider } from "@/lib/game-context";
import { useThemePreference } from "@/lib/theme";
import { PlayHomeScreen } from "@/screens/PlayHomeScreen";
import { PlayScreen } from "@/screens/PlayScreen";
import { ProgressScreen } from "@/screens/ProgressScreen";
import { ResultsScreen } from "@/screens/ResultsScreen";
import { ReviewScreen } from "@/screens/ReviewScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";

type ReviewOrigin = "home" | "results" | "progress";

type LocationState = {
  pathname: string;
  sessionId: string;
  from: ReviewOrigin;
};

function readLocation(): LocationState {
  const params = new URLSearchParams(window.location.search);
  const fromParam = params.get("from");
  const from: ReviewOrigin =
    fromParam === "results" ? "results" : fromParam === "progress" ? "progress" : "home";
  return {
    pathname: window.location.pathname || "/",
    sessionId: params.get("sessionId") ?? "",
    from,
  };
}

function RouterView({
  themePreference,
  onChangeTheme,
}: {
  themePreference: ReturnType<typeof useThemePreference>["preference"];
  onChangeTheme: ReturnType<typeof useThemePreference>["setPreference"];
}) {
  const [loc, setLoc] = useState<LocationState>(readLocation);

  useEffect(() => {
    const onPopState = () => setLoc(readLocation());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((url: string, replace = false) => {
    if (replace) {
      window.history.replaceState(null, "", url);
    } else {
      window.history.pushState(null, "", url);
    }
    setLoc(readLocation());
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const goHome = useCallback(() => navigate("/", true), [navigate]);
  const goTab = useCallback((tab: TabRoute) => navigate(tab, false), [navigate]);
  const goPlay = useCallback(() => navigate("/play", false), [navigate]);
  const goPlayReplace = useCallback(() => navigate("/play", true), [navigate]);
  const goResults = useCallback(
    (sessionId: string) => navigate(`/results?sessionId=${encodeURIComponent(sessionId)}`, true),
    [navigate],
  );
  const goReviewFromResults = useCallback(
    (sessionId: string) =>
      navigate(`/review?sessionId=${encodeURIComponent(sessionId)}&from=results`, false),
    [navigate],
  );
  const goReviewFromHome = useCallback(
    (sessionId: string) =>
      navigate(`/review?sessionId=${encodeURIComponent(sessionId)}&from=home`, false),
    [navigate],
  );
  const goReviewFromProgress = useCallback(
    (sessionId: string) =>
      navigate(`/review?sessionId=${encodeURIComponent(sessionId)}&from=progress`, false),
    [navigate],
  );
  const goProgress = useCallback(() => navigate("/progress", false), [navigate]);

  const isTabRoute =
    loc.pathname === "/" || loc.pathname === "/progress" || loc.pathname === "/settings";

  return (
    <div className="min-h-dvh overflow-x-hidden bg-background text-foreground">
      {loc.pathname === "/play" ? (
        <PlayScreen
          onLeave={() => navigate("/", false)}
          onComplete={goResults}
          onMissingSession={goHome}
        />
      ) : loc.pathname === "/results" ? (
        <ResultsScreen
          sessionId={loc.sessionId}
          onReview={goReviewFromResults}
          onPlayAgain={goPlayReplace}
          onBackHome={goHome}
        />
      ) : loc.pathname === "/review" ? (
        <ReviewScreen
          sessionId={loc.sessionId}
          backLabel={
            loc.from === "results"
              ? "Back to score"
              : loc.from === "progress"
                ? "Back to progress"
                : "Back"
          }
          onBack={() =>
            loc.from === "results"
              ? navigate(`/results?sessionId=${encodeURIComponent(loc.sessionId)}`, true)
              : loc.from === "progress"
                ? navigate("/progress", false)
                : navigate("/", false)
          }
          onBackHome={goHome}
        />
      ) : loc.pathname === "/progress" ? (
        <ProgressScreen onOpenSessionReview={goReviewFromProgress} />
      ) : loc.pathname === "/settings" ? (
        <SettingsScreen
          themePreference={themePreference}
          onChangeTheme={onChangeTheme}
        />
      ) : (
        <PlayHomeScreen
          onOpenPlay={goPlay}
          onOpenSessionReview={goReviewFromHome}
          onOpenProgress={goProgress}
        />
      )}

      {isTabRoute ? (
        <FloatingTabBar
          activePath={
            (loc.pathname === "/progress" || loc.pathname === "/settings"
              ? loc.pathname
              : "/") as TabRoute
          }
          onSelect={goTab}
        />
      ) : null}
    </div>
  );
}

export default function App() {
  const { preference, setPreference } = useThemePreference();
  return (
    <GameProvider>
      <RouterView themePreference={preference} onChangeTheme={setPreference} />
    </GameProvider>
  );
}
