import { describe, expect, it } from "vitest";
import {
  InvalidQuestionsError,
  MAX_ANSWER_LENGTH,
  MAX_QUESTIONS,
  MAX_QUESTION_LENGTH,
  collectAnswers,
  validateQuestions,
} from "./customer-question";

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

describe("collectAnswers", () => {
  const questions = [
    { id: "eircode", label: "Your Eircode", required: true },
    { id: "day", label: "Best day for a visit", required: false },
  ];

  it("keeps the order of the questions, trims answers and leaves out blank optional ones", () => {
    expect(collectAnswers(questions, { day: " Friday ", eircode: "D02 R590" })).toEqual({
      ok: true,
      answers: [
        { question: "Your Eircode", answer: "D02 R590" },
        { question: "Best day for a visit", answer: "Friday" },
      ],
    });
    expect(collectAnswers(questions, { eircode: "D02 R590", day: "  " })).toEqual({ ok: true, answers: [{ question: "Your Eircode", answer: "D02 R590" }] });
  });

  it("drops answers to questions the business no longer asks", () => {
    expect(collectAnswers([], { removed: "Old answer", toString: "x" })).toEqual({ ok: true, answers: [] });
  });

  it("names the question that is missing or too long", () => {
    expect(collectAnswers(questions, { eircode: "   " })).toEqual({ ok: false, questionId: "eircode", message: "Please answer this question" });
    expect(collectAnswers(questions, { eircode: "D02", day: "x".repeat(MAX_ANSWER_LENGTH + 1) })).toMatchObject({ ok: false, questionId: "day" });
  });
});
