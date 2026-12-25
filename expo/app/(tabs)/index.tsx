import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { QUESTION_CATEGORIES, type PlayCategory } from "@/data/questions";
import { getAccuracy, getVisibleStreak } from "@/lib/game";
import { useGame } from "@/lib/game-context";

const categoryDetails: Record<(typeof QUESTION_CATEGORIES)[number], string> = {
  "Everyday Science": "Simple science, easy to forget",
  "Logical Thinking": "Patterns, rules and conclusions",
  "Real-World Thinking": "Claims, choices and useful context",
  "Fact or Myth": "Check familiar statements",
  "AI vs You": "Find the gap in an AI's answer",
};

function formattedDate() {
  return new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
}

export default function PlayHomeScreen() {
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance();
  const { data, ready, saveError, startSession, retrySave } = useGame();
  const [selectedCategory, setSelectedCategory] = useState<PlayCategory>("Mixed Challenge");
  const today = useMemo(() => new Date(), []);
  const currentStreak = getVisibleStreak(data);
  const accuracy = getAccuracy(data.totalCorrect, data.totalAnswered);
  const recent = data.recentSessions[0];

  const startOrResume = () => {
    if (!ready) return;
    if (data.activeSession) {
      router.push("/play");
      return;
    }
    if (startSession(selectedCategory)) router.push("/play");
  };

  const startCategory = (category: PlayCategory) => {
    if (!ready || data.activeSession) return;
    setSelectedCategory(category);
    if (startSession(category)) router.push("/play");
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: Platform.OS === "ios" ? 20 : insets.top + 20,
        paddingBottom: Platform.OS === "web" ? tabClearance + 20 : 28,
        maxWidth: 700,
        width: "100%",
        alignSelf: "center",
      }}
      showsVerticalScrollIndicator={false}
    >
      <View className="flex-row items-center justify-between">
        <Text className="text-[15px] font-semibold tracking-[1.4px] text-primary">THINK FIRST</Text>
        <Text className="text-[13px] text-muted-foreground">{formattedDate()}</Text>
      </View>

      <View className="mt-8">
        <Text className="text-[34px] font-semibold leading-[42px] text-foreground">Think for yourself.</Text>
        <Text className="mt-2 text-[17px] leading-[23px] text-muted-foreground">
          Five questions. One fresh perspective.
        </Text>
      </View>

      <View className="mt-7 flex-row gap-2">
        <View className="min-h-[74px] flex-1 justify-center rounded-card bg-card px-3">
          <Text className="text-[22px] font-semibold text-foreground">{currentStreak}</Text>
          <Text className="mt-1 text-[13px] text-muted-foreground">day streak</Text>
        </View>
        <View className="min-h-[74px] flex-1 justify-center rounded-card bg-card px-3">
          <Text className="text-[22px] font-semibold text-foreground">{data.totalAnswered ? `${data.bestScore}/5` : "—"}</Text>
          <Text className="mt-1 text-[13px] text-muted-foreground">best score</Text>
        </View>
        <View className="min-h-[74px] flex-1 justify-center rounded-card bg-card px-3">
          <Text className="text-[22px] font-semibold text-foreground">{data.totalAnswered ? `${accuracy}%` : "—"}</Text>
          <Text className="mt-1 text-[13px] text-muted-foreground">accuracy</Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={data.activeSession ? "Continue your saved challenge" : `Play ${selectedCategory}`}
        disabled={!ready}
        onPress={startOrResume}
        className="mt-7 min-h-[56px] items-center justify-center rounded-control bg-primary px-5 active:opacity-80 disabled:opacity-50"
      >
        <Text className="text-[17px] font-semibold text-primary-foreground">
          {data.activeSession ? "Continue challenge" : selectedCategory === "Mixed Challenge" ? "Play Mixed Challenge" : `Play ${selectedCategory}`}
        </Text>
      </Pressable>

      <View className="mt-8">
        <Text className="mb-3 text-[15px] font-semibold text-foreground">Choose a challenge</Text>
        <View className="gap-2">
          {QUESTION_CATEGORIES.map((category) => {
            const selected = selectedCategory === category;
            return (
              <Pressable
                key={category}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: !ready || Boolean(data.activeSession) }}
                disabled={!ready || Boolean(data.activeSession)}
                onPress={() => startCategory(category)}
                className={`min-h-[58px] flex-row items-center justify-between rounded-control border px-4 active:opacity-80 disabled:opacity-50 ${selected ? "border-primary bg-secondary" : "border-border bg-card"}`}
              >
                <View className="flex-1">
                  <Text className={`text-[15px] font-medium ${selected ? "text-primary" : "text-foreground"}`}>{category}</Text>
                  <Text className="mt-1 text-[13px] text-muted-foreground">{categoryDetails[category]}</Text>
                </View>
                <Text className="ml-3 text-[13px] font-semibold text-muted-foreground">5 Qs</Text>
              </Pressable>
            );
          })}
        </View>
        {data.activeSession ? (
          <Text className="mt-3 text-[13px] leading-[19px] text-muted-foreground">
            Finish your saved challenge before starting another.
          </Text>
        ) : null}
      </View>

      <View className="mt-8 border-t border-border pt-5">
        <Text className="text-[15px] font-semibold text-foreground">Recent activity</Text>
        {recent ? (
          <View className="mt-3 flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="text-[15px] text-foreground">{recent.category}</Text>
              <Text className="mt-1 text-[13px] text-muted-foreground">
                {new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(recent.completedAt))}
              </Text>
            </View>
            <Text className="text-[17px] font-semibold text-primary">{recent.score}/5</Text>
          </View>
        ) : (
          <Text className="mt-2 text-[14px] leading-[20px] text-muted-foreground">Your first completed challenge will appear here.</Text>
        )}
      </View>

      {saveError ? (
        <View className="mt-6 rounded-control border border-destructive/40 bg-card p-4">
          <Text className="text-[14px] leading-[20px] text-foreground">Progress could not be saved on this device.</Text>
          <Pressable onPress={retrySave} className="mt-2 min-h-[44px] justify-center">
            <Text className="text-[15px] font-semibold text-primary">Try again</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}