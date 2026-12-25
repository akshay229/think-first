import { useCallback, useEffect, useState } from "react";
import { FloatingTabBar, type TabRoute } from "@/components/FloatingTabBar";
import { GameProvider } from "@/lib/game-context";
import { PlayHomeScreen } from "@/screens/PlayHomeScreen";
import { PlayScreen } from "@/screens/PlayScreen";
import { ProgressScreen } from "@/screens/ProgressScreen";
import { ResultsScreen } from "@/screens/ResultsScreen";
import { ReviewScreen } from "@/screens/ReviewScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";

type LocationState = {
  pathname: string;
  sessionId: string;
};

function readLocation(): LocationState {
  const params = new URLSearchParams(window.location.search);
  return {
    pathname: window.location.pathname || "/",
    sessionId: params.get("sessionId") ?? "",
  };
}

function RouterView() {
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
  const goReview = useCallback(
    (sessionId: string) => navigate(`/review?sessionId=${encodeURIComponent(sessionId)}`, false),
    [navigate],
  );

  const isTabRoute = loc.pathname === "/" || loc.pathname === "/progress" || loc.pathname === "/settings";

  return (
    <div className="min-h-screen bg-background text-foreground">
      {loc.pathname === "/play" ? (
        <PlayScreen
          onLeave={() => navigate("/", false)}
          onComplete={goResults}
          onMissingSession={goHome}
        />
      ) : loc.pathname === "/results" ? (
        <ResultsScreen
          sessionId={loc.sessionId}
          onReview={goReview}
          onPlayAgain={goPlayReplace}
          onBackHome={goHome}
        />
      ) : loc.pathname === "/review" ? (
        <ReviewScreen
          sessionId={loc.sessionId}
          onBackToScore={(id) => navigate(`/results?sessionId=${encodeURIComponent(id)}`, true)}
          onBackHome={goHome}
        />
      ) : loc.pathname === "/progress" ? (
        <ProgressScreen />
      ) : loc.pathname === "/settings" ? (
        <SettingsScreen />
      ) : (
        <PlayHomeScreen onOpenPlay={goPlay} />
      )}

      {isTabRoute ? (
        <FloatingTabBar
          activePath={(loc.pathname === "/progress" || loc.pathname === "/settings" ? loc.pathname : "/") as TabRoute}
          onSelect={goTab}
        />
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <RouterView />
    </GameProvider>
  );
}
