import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { QUESTION_BY_ID } from "@/data/questions";
import { useGame } from "@/lib/game-context";

const letters = ["A", "B", "C", "D"];

export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ sessionId?: string }>();
  const sessionId = typeof params.sessionId === "string" ? params.sessionId : "";
  const { data } = useGame();
  const session = data.recentSessions.find((item) => item.id === sessionId);
  const questions = useMemo(() => session?.questionIds.map((id) => QUESTION_BY_ID.get(id)).filter((item) => item !== undefined) ?? [], [session]);

  useEffect(() => {
    if (!session) router.replace("/(tabs)");
  }, [session]);

  if (!session || questions.length !== 5) return <View className="flex-1 bg-background" />;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 28 + insets.bottom,
          maxWidth: 700,
          width: "100%",
          alignSelf: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to your score"
          onPress={() => router.back()}
          className="min-h-[44px] self-start justify-center rounded-control bg-secondary px-4 active:opacity-80"
        >
          <Text className="text-[14px] font-medium text-secondary-foreground">Your score · {session.score}/5</Text>
        </Pressable>
        <Text className="mt-6 text-[27px] font-semibold leading-[35px] text-foreground">Review answers</Text>
        <Text className="mt-2 text-[14px] leading-[20px] text-muted-foreground">{session.category}</Text>

        <View className="mt-6 gap-7">
          {questions.map((question, index) => {
            const playerAnswer = session.answers[index];
            const correct = playerAnswer === question.answerIndex;
            return (
              <View key={question.id} className="border-t border-border pt-5">
                <View className="flex-row items-baseline justify-between gap-3">
                  <Text className="flex-1 text-[12px] font-semibold tracking-[0.4px] text-primary">
                    QUESTION {index + 1} · {question.category.toUpperCase()}
                  </Text>
                  <Text className={`text-[12px] font-semibold ${correct ? "text-primary" : "text-destructive"}`}>
                    {correct ? "CORRECT" : "REVISIT"}
                  </Text>
                </View>
                <Text className="mt-2 text-[17px] font-semibold leading-[24px] text-foreground">{question.prompt}</Text>
                <View className="mt-3 gap-2">
                  {question.options.map((option, optionIndex) => {
                    const isCorrect = optionIndex === question.answerIndex;
                    const isPlayerChoice = optionIndex === playerAnswer;
                    return (
                      <View
                        key={`${question.id}-review-${optionIndex}`}
                        className={`min-h-[46px] flex-row items-center gap-2 rounded-control px-3 ${isCorrect ? "bg-secondary" : isPlayerChoice ? "bg-card" : ""}`}
                      >
                        <Text className={`w-6 text-[13px] font-semibold ${isCorrect ? "text-primary" : "text-muted-foreground"}`}>{letters[optionIndex]}</Text>
                        <Text className="flex-1 text-[14px] leading-[20px] text-foreground">{option}</Text>
                        {isCorrect ? <Text className="text-[11px] font-semibold text-primary">RIGHT</Text> : null}
                        {isPlayerChoice && !isCorrect ? <Text className="text-[11px] font-semibold text-destructive">YOUR PICK</Text> : null}
                      </View>
                    );
                  })}
                </View>
                <Text className="mt-3 text-[14px] leading-[21px] text-muted-foreground">{question.explanation}</Text>
                <View className="mt-3 rounded-control bg-card p-3">
                  <Text className="text-[12px] font-semibold text-primary">THINKING TAKEAWAY</Text>
                  <Text className="mt-1 text-[14px] leading-[20px] text-foreground">{question.takeaway}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <Pressable
          onPress={() => router.replace("/(tabs)")}
          className="mt-8 min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
        >
          <Text className="text-[16px] font-semibold text-primary-foreground">Back to challenges</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}