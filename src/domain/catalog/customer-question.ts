// A question with no price on the request form, such as "Eircode" or "Best day for a visit".
export type CustomerQuestion = { id: string; label: string; required: boolean };

export const MAX_QUESTIONS = 5;
export const MAX_QUESTION_LENGTH = 80;

export class InvalidQuestionsError extends Error {}

export function validateQuestions(questions: readonly CustomerQuestion[]): void {
  if (questions.length > MAX_QUESTIONS) throw new InvalidQuestionsError(`At most ${MAX_QUESTIONS} questions`);
  const ids = new Set<string>();
  for (const { id, label } of questions) {
    if (ids.has(id)) throw new InvalidQuestionsError("Question ids must be unique");
    ids.add(id);
    const text = label.trim();
    if (text.length === 0 || text.length > MAX_QUESTION_LENGTH) {
      throw new InvalidQuestionsError(`A question must be 1 to ${MAX_QUESTION_LENGTH} characters`);
    }
  }
}
