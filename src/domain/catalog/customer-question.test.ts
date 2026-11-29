import { describe, expect, it } from "vitest";
import { InvalidQuestionsError, MAX_QUESTIONS, MAX_QUESTION_LENGTH, validateQuestions } from "./customer-question";

const question = (id: string, label = "Your Eircode") => ({ id, label, required: false });

describe("validateQuestions", () => {
  it("accepts up to the maximum number of questions", () => {
    expect(() => validateQuestions(Array.from({ length: MAX_QUESTIONS }, (_, i) => question(`q${i}`)))).not.toThrow();
  });

  it.each([
    ["too many", Array.from({ length: MAX_QUESTIONS + 1 }, (_, i) => question(`q${i}`))],
    ["a repeated id", [question("q1"), question("q1", "Best day")]],
    ["a blank label", [question("q1", "   ")]],
    ["a long label", [question("q1", "x".repeat(MAX_QUESTION_LENGTH + 1))]],
  ])("rejects %s", (_name, questions) => {
    expect(() => validateQuestions(questions)).toThrow(InvalidQuestionsError);
  });
});
