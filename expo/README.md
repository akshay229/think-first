# Think First

Think First is an offline-first daily thinking game for adults. A session has five multiple-choice questions across Everyday Science, Logical Thinking, Real-World Thinking, Fact or Myth, and AI vs You. There is no timer, and an explanation and short thinking takeaway appear only after an answer is selected.

## Project structure

- `app/` contains the play, question, score, review, progress, and settings screens, with native tabs on phones and a matching bar in Quick view.
- `data/questions.ts` holds the 60 original bundled questions and their answer explanations.
- `lib/game.ts` contains question selection, scoring, calendar-day streaks, and completed-session rules.
- `lib/storage.ts` validates and saves progress and preferences in AsyncStorage on this device.
- `lib/game-context.tsx` connects the screens to local game state and safely saves an interrupted session for later.
- `assets/think-first-answer-cue.mp3` is the optional local sound cue. Vibration is optional and can be turned off.

## Local data

Completed scores, category accuracy, the current and longest streak, recent question IDs, the most recent completed sessions, an unfinished five-question session, and sound/vibration preferences are saved on the device. Only finishing all five questions records a completed session or changes the streak. A second session on the same local calendar day does not add another streak day; missing a day resets the next completed streak to one. Resetting progress clears scores and unfinished play while retaining the two feedback preferences.

No account, network service, remote question source, advertising, or AI service is used by gameplay. A question explanation works with the internet disconnected after installation.

## Build and checks

The app is an Expo / React Native project. Run the scripts from this folder:

- `bun run dev` — start Expo's browser-compatible preview.
- `bun run lint` — check the app source.
- `tsgo --noEmit` — check native TypeScript.
- `tsgo --noEmit -p tsconfig.web.json` — check Quick view TypeScript.
- `bun test lib/game.test.ts` — test question structure, selection, scoring, streak, and storage validation.

Build an Android installation or Play Store bundle using the project's configured Expo/EAS native build flow. Google Play publishing requires a paid Google developer account; App Store distribution additionally requires an Apple developer account.