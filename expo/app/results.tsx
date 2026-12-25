import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { QUESTION_BY_ID } from "@/data/questions";
import { getAccuracy } from "@/lib/game";
import { useGame } from "@/lib/game-context";

function encouragement(score: number): string {
  if (score === 5) return "A clear run. Keep asking good questions.";
  if (score >= 3) return "A thoughtful round. Every answer gave you something to test.";
  return "Curiosity counts. Take a look at the reasoning behind each answer.";
}

export default function ResultsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ sessionId?: string }>();
  const sessionId = typeof params.sessionId === "string" ? params.sessionId : "";
  const { data, startSession } = useGame();
  const result = data.recentSessions.find((session) => session.id === sessionId);
  const questions = useMemo(() => result?.questionIds.map((id) => QUESTION_BY_ID.get(id)).filter((item) => item !== undefined) ?? [], [result]);
  const score = result?.score ?? 0;
  const accuracy = getAccuracy(score, 5);

  useEffect(() => {
    if (!result) router.replace("/(tabs)");
  }, [result]);

  if (!result || questions.length !== 5) return <View className="flex-1 bg-background" />;

  const playAgain = () => {
    if (startSession(result.category)) router.replace("/play");
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 22,
          paddingTop: 30,
          paddingBottom: 28 + insets.bottom,
          maxWidth: 680,
          width: "100%",
          alignSelf: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="text-[13px] font-semibold tracking-[1.4px] text-primary">CHALLENGE COMPLETE</Text>
        <Text className="mt-5 text-[30px] font-semibold leading-[38px] text-foreground">Your thinking, in focus.</Text>
        <View className="mt-7 flex-row items-end gap-3">
          <Text className="text-[62px] font-bold leading-[70px] text-primary">{score}</Text>
          <Text className="mb-2 text-[23px] font-medium text-muted-foreground">/ 5</Text>
        </View>
        <Text className="mt-1 text-[17px] leading-[24px] text-foreground">{encouragement(score)}</Text>

        <View className="mt-6 flex-row gap-2 rounded-card bg-card p-4">
          <View className="flex-1">
            <Text className="text-[22px] font-semibold text-foreground">{accuracy}%</Text>
            <Text className="mt-1 text-[13px] text-muted-foreground">round accuracy</Text>
          </View>
          <View className="w-px bg-border" />
          <View className="flex-1 pl-4">
            <Text className="text-[17px] font-semibold text-foreground">{result.category}</Text>
            <Text className="mt-1 text-[13px] text-muted-foreground">five questions, completed</Text>
          </View>
        </View>

        <View className="mt-8 gap-3">
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace(`/review?sessionId=${encodeURIComponent(result.id)}`)}
            className="min-h-[54px] items-center justify-center rounded-control bg-primary active:opacity-80"
          >
            <Text className="text-[16px] font-semibold text-primary-foreground">Review answers</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={playAgain}
            className="min-h-[52px] items-center justify-center rounded-control bg-secondary active:opacity-80"
          >
            <Text className="text-[16px] font-semibold text-secondary-foreground">Play again</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/(tabs)")}
            className="min-h-[48px] items-center justify-center rounded-control active:bg-card"
          >
            <Text className="text-[15px] font-medium text-muted-foreground">Back to challenges</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}