import {
  QUESTION_BY_ID,
  QUESTION_CATEGORIES,
  QUESTIONS,
  type Question,
  type QuestionCategory,
} from "@/data/questions";

/**
 * Abstraction for loading Think First questions.
 * Keeps question selection and game logic decoupled from the data source so new
 * local questions or a future optional online provider can be plugged in without
 * changing the game engine.
 */
export interface QuestionProvider {
  readonly id: string;
  getQuestions(): readonly Question[];
  getById(id: string): Question | undefined;
  getCategories(): readonly QuestionCategory[];
}

export const localQuestionProvider: QuestionProvider = {
  id: "local-static-v1",
  getQuestions: () => QUESTIONS,
  getById: (id: string) => QUESTION_BY_ID.get(id),
  getCategories: () => QUESTION_CATEGORIES,
};
