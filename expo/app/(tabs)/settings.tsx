import { useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Toggle } from "@/components/native/Toggle";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { useGame } from "@/lib/game-context";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance();
  const { data, saveError, updateSettings, resetProgress, retrySave } = useGame();
  const [confirmReset, setConfirmReset] = useState(false);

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
      <Text className="text-[13px] font-semibold tracking-[1.4px] text-primary">MAKE IT YOURS</Text>
      <Text className="mt-2 text-[30px] font-semibold leading-[38px] text-foreground">Settings</Text>

      <View className="mt-7 border-b border-border pb-4">
        <Text className="mb-2 text-[17px] font-semibold text-foreground">Feedback</Text>
        <Toggle
          label="Sound effects"
          detail="A quiet cue after you choose an answer"
          value={data.settings.soundEnabled}
          onChange={(soundEnabled) => updateSettings({ soundEnabled })}
          tint="#52e0d0"
        />
        <View className="mt-3">
          <Toggle
            label="Vibration"
            detail="A light touch when you answer"
            value={data.settings.vibrationEnabled}
            onChange={(vibrationEnabled) => updateSettings({ vibrationEnabled })}
            tint="#52e0d0"
          />
        </View>
      </View>

      <View className="mt-7 border-b border-border pb-5">
        <Text className="text-[17px] font-semibold text-foreground">Progress</Text>
        <Text className="mt-2 text-[14px] leading-[20px] text-muted-foreground">
          Reset removes your scores, streaks and any unfinished challenge. Your sound and vibration choices stay as they are.
        </Text>
        {!confirmReset ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setConfirmReset(true)}
            className="mt-3 min-h-[48px] self-start justify-center rounded-control border border-destructive/50 px-4 active:opacity-80"
          >
            <Text className="text-[15px] font-medium text-destructive">Reset progress</Text>
          </Pressable>
        ) : (
          <View className="mt-4 rounded-control border border-destructive/50 bg-card p-4">
            <Text className="text-[15px] font-semibold text-foreground">Clear your progress?</Text>
            <Text className="mt-1 text-[14px] leading-[20px] text-muted-foreground">This cannot be undone.</Text>
            <View className="mt-3 flex-row gap-3">
              <Pressable onPress={() => setConfirmReset(false)} className="min-h-[44px] min-w-[72px] items-center justify-center rounded-control bg-secondary px-4 active:opacity-80">
                <Text className="text-[15px] font-medium text-secondary-foreground">Keep it</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  resetProgress();
                  setConfirmReset(false);
                }}
                className="min-h-[44px] min-w-[72px] items-center justify-center rounded-control bg-destructive px-4 active:opacity-80"
              >
                <Text className="text-[15px] font-semibold text-destructive-foreground">Reset</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>

      <View className="mt-7">
        <Text className="text-[17px] font-semibold text-foreground">About Think First</Text>
        <Text className="mt-2 text-[14px] leading-[21px] text-muted-foreground">
          Think for yourself. A small daily space for science, logic and better questions.
        </Text>
      </View>

      <View className="mt-6 rounded-control bg-card p-4">
        <Text className="text-[15px] font-semibold text-foreground">Privacy</Text>
        <Text className="mt-2 text-[14px] leading-[21px] text-muted-foreground">
          Your answers and progress stay on this device. Think First works offline and does not use accounts, ads or an AI service.
        </Text>
      </View>

      {saveError ? (
        <View className="mt-6 rounded-control border border-destructive/40 bg-card p-4">
          <Text className="text-[14px] leading-[20px] text-foreground">Your latest change may not have been saved.</Text>
          <Pressable onPress={retrySave} className="mt-2 min-h-[44px] justify-center">
            <Text className="text-[15px] font-semibold text-primary">Try again</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}