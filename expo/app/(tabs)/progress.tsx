import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { QUESTION_CATEGORIES } from "@/data/questions";
import { getAccuracy, getVisibleStreak } from "@/lib/game";
import { useGame } from "@/lib/game-context";

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance();
  const { data } = useGame();
  const accuracy = getAccuracy(data.totalCorrect, data.totalAnswered);
  const currentStreak = getVisibleStreak(data);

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
      <Text className="text-[13px] font-semibold tracking-[1.4px] text-primary">YOUR PRACTICE</Text>
      <Text className="mt-2 text-[30px] font-semibold leading-[38px] text-foreground">Progress</Text>
      <Text className="mt-2 text-[15px] leading-[21px] text-muted-foreground">A record of completed challenges, nothing more.</Text>

      <View className="mt-7 flex-row flex-wrap gap-2">
        <View className="min-h-[86px] w-[48%] flex-1 justify-center rounded-card bg-card px-4">
          <Text className="text-[26px] font-semibold text-foreground">{currentStreak}</Text>
          <Text className="mt-1 text-[13px] text-muted-foreground">current streak</Text>
        </View>
        <View className="min-h-[86px] w-[48%] flex-1 justify-center rounded-card bg-card px-4">
          <Text className="text-[26px] font-semibold text-foreground">{data.longestStreak}</Text>
          <Text className="mt-1 text-[13px] text-muted-foreground">longest streak</Text>
        </View>
        <View className="min-h-[86px] w-[48%] flex-1 justify-center rounded-card bg-card px-4">
          <Text className="text-[26px] font-semibold text-foreground">{data.totalAnswered}</Text>
          <Text className="mt-1 text-[13px] text-muted-foreground">questions answered</Text>
        </View>
        <View className="min-h-[86px] w-[48%] flex-1 justify-center rounded-card bg-card px-4">
          <Text className="text-[26px] font-semibold text-foreground">{data.totalCorrect}</Text>
          <Text className="mt-1 text-[13px] text-muted-foreground">correct answers</Text>
        </View>
      </View>

      <View className="mt-7 flex-row items-end justify-between border-b border-border pb-4">
        <View>
          <Text className="text-[13px] text-muted-foreground">overall accuracy</Text>
          <Text className="mt-1 text-[28px] font-semibold text-foreground">{data.totalAnswered ? `${accuracy}%` : "—"}</Text>
        </View>
        <View className="items-end">
          <Text className="text-[13px] text-muted-foreground">best score</Text>
          <Text className="mt-1 text-[22px] font-semibold text-foreground">{data.totalAnswered ? `${data.bestScore}/5` : "—"}</Text>
        </View>
      </View>

      <View className="mt-7">
        <Text className="mb-3 text-[17px] font-semibold text-foreground">Accuracy by category</Text>
        <View className="gap-4">
          {QUESTION_CATEGORIES.map((category) => {
            const progress = data.categoryProgress[category];
            const percent = getAccuracy(progress.correct, progress.answered);
            return (
              <View key={category}>
                <View className="flex-row items-baseline justify-between gap-3">
                  <Text className="flex-1 text-[15px] text-foreground">{category}</Text>
                  <Text className="text-[13px] text-muted-foreground">
                    {progress.answered ? `${percent}% · ${progress.correct}/${progress.answered}` : "Not played"}
                  </Text>
                </View>
                <View className="mt-2 h-[5px] overflow-hidden rounded-full bg-muted">
                  {progress.answered ? <View className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} /> : null}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {data.totalAnswered === 0 ? (
        <Text className="mt-6 text-[14px] leading-[20px] text-muted-foreground">
          Your statistics will appear here after your first completed challenge.
        </Text>
      ) : null}
    </ScrollView>
  );
}