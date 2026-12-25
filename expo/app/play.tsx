import { router } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { useAudioPlayer } from "expo-audio";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { QUESTION_BY_ID } from "@/data/questions";
import { impact, tick } from "@/lib/haptics";
import { useGame } from "@/lib/game-context";

const answerCue = require("@/assets/think-first-answer-cue.mp3");
const letters = ["A", "B", "C", "D"];

export default function PlayScreen() {
  const insets = useSafeAreaInsets();
  const { data, ready, answerQuestion, advanceQuestion } = useGame();
  const session = data.activeSession;
  const questionIds = session?.questionIds ?? [];
  const questions = useMemo(() => questionIds.map((id) => QUESTION_BY_ID.get(id)).filter((item) => item !== undefined), [questionIds]);
  const question = questions[session?.currentIndex ?? 0];
  const selectedAnswer = session?.answers[session.currentIndex] ?? null;
  const audioPlayer = useAudioPlayer(answerCue);
  const locked = useRef(false);

  useEffect(() => {
    if (ready && !session) router.replace("/(tabs)");
  }, [ready, session]);

  useEffect(() => {
    locked.current = selectedAnswer !== null;
  }, [selectedAnswer]);

  if (!ready || !session || !question || questions.length !== 5) {
    return <View className="flex-1 bg-background" />;
  }

  const handleAnswer = (answerIndex: number) => {
    if (locked.current || selectedAnswer !== null) return;
    locked.current = true;
    const accepted = answerQuestion(answerIndex);
    if (!accepted) {
      locked.current = false;
      return;
    }
    if (data.settings.vibrationEnabled) impact();
    if (data.settings.soundEnabled) {
      audioPlayer.pause();
      void audioPlayer.seekTo(0).then(() => audioPlayer.play()).catch(() => undefined);
    }
  };

  const handleNext = () => {
    const result = advanceQuestion();
    if (!result.moved && !result.completed) return;
    if (result.completed) router.replace(`/results?sessionId=${encodeURIComponent(session.id)}`);
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView
        className="flex-1"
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
        <View className="flex-row items-center justify-between">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Leave challenge and save your place"
            onPress={() => router.back()}
            className="min-h-[44px] min-w-[92px] justify-center rounded-control bg-secondary px-3 active:opacity-80"
          >
            <Text className="text-[14px] font-medium text-secondary-foreground">Leave</Text>
          </Pressable>
          <Text className="text-[14px] font-medium text-muted-foreground">
            {session.currentIndex + 1} of 5
          </Text>
        </View>

        <View className="mt-7 flex-row gap-2" accessibilityLabel={`Question ${session.currentIndex + 1} of 5`}>
          {questions.map((_, index) => {
            const answered = session.answers[index] !== null;
            return (
              <View
                key={`${session.id}-step-${index}`}
                className={`h-[4px] flex-1 rounded-full ${index === session.currentIndex ? "bg-primary" : answered ? "bg-primary/60" : "bg-muted"}`}
              />
            );
          })}
        </View>

        <View className="mt-8 flex-row items-center justify-between">
          <Text className="flex-1 text-[13px] font-semibold tracking-[0.3px] text-primary">{question.category}</Text>
          <Text className="text-[13px] text-muted-foreground">{question.difficulty}</Text>
        </View>

        <Text className="mt-4 text-[26px] font-semibold leading-[34px] text-foreground">
          {question.prompt}
        </Text>

        <View className="mt-6 gap-3">
          {question.options.map((option, answerIndex) => {
            const correct = selectedAnswer !== null && answerIndex === question.answerIndex;
            const incorrectSelection = selectedAnswer === answerIndex && selectedAnswer !== question.answerIndex;
            const selected = selectedAnswer === answerIndex;
            return (
              <Pressable
                key={`${question.id}-${answerIndex}`}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: selectedAnswer !== null }}
                accessibilityLabel={`${letters[answerIndex]}. ${option}${correct ? ", correct answer" : incorrectSelection ? ", your answer, incorrect" : ""}`}
                disabled={selectedAnswer !== null}
                onPress={() => handleAnswer(answerIndex)}
                className={`min-h-[64px] flex-row items-center gap-3 rounded-control border px-4 active:opacity-80 disabled:opacity-100 ${correct ? "border-primary bg-secondary" : incorrectSelection ? "border-destructive/70 bg-card" : "border-border bg-card"}`}
              >
                <View className={`h-[34px] w-[34px] items-center justify-center rounded-full ${correct ? "bg-primary" : incorrectSelection ? "bg-destructive" : "bg-secondary"}`}>
                  <Text className={`text-[14px] font-semibold ${correct ? "text-primary-foreground" : incorrectSelection ? "text-destructive-foreground" : "text-secondary-foreground"}`}>
                    {letters[answerIndex]}
                  </Text>
                </View>
                <Text className="flex-1 text-[16px] leading-[23px] text-foreground">{option}</Text>
                {correct ? <Text className="ml-2 text-[12px] font-semibold text-primary">RIGHT</Text> : null}
                {incorrectSelection ? <Text className="ml-2 text-[12px] font-semibold text-destructive">YOUR PICK</Text> : null}
              </Pressable>
            );
          })}
        </View>

        {selectedAnswer !== null ? (
          <View
            accessibilityLiveRegion="polite"
            className={`mt-5 rounded-card border p-4 ${selectedAnswer === question.answerIndex ? "border-primary/50 bg-card" : "border-destructive/40 bg-card"}`}
          >
            <Text className={`text-[17px] font-semibold ${selectedAnswer === question.answerIndex ? "text-primary" : "text-destructive"}`}>
              {selectedAnswer === question.answerIndex ? "That’s right" : "Not quite — here’s why"}
            </Text>
            <Text className="mt-2 text-[15px] leading-[22px] text-foreground">{question.explanation}</Text>
            <View className="mt-4 border-t border-border pt-3">
              <Text className="text-[13px] font-semibold text-primary">THINKING TAKEAWAY</Text>
              <Text className="mt-1 text-[14px] leading-[20px] text-muted-foreground">{question.takeaway}</Text>
            </View>
          </View>
        ) : null}

        {selectedAnswer !== null ? (
          <Pressable
            accessibilityRole="button"
            onPress={handleNext}
            className="mt-5 min-h-[54px] items-center justify-center rounded-control bg-primary active:opacity-80"
          >
            <Text className="text-[16px] font-semibold text-primary-foreground">
              {session.currentIndex === 4 ? "See your score" : "Next question"}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}