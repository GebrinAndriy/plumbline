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

export const MAX_ANSWER_LENGTH = 300;

// The label is copied, so a question renamed or removed later does not change what the customer answered.
export type LeadAnswer = { question: string; answer: string };

export const answerField = (questionId: string) => `answer.${questionId}`;

export type CollectedAnswers = { ok: true; answers: LeadAnswer[] } | { ok: false; questionId: string; message: string };

// Answers to questions the business no longer asks are dropped; a blank optional one is left out.
export function collectAnswers(questions: readonly CustomerQuestion[], given: Readonly<Record<string, string>>): CollectedAnswers {
  const answers: LeadAnswer[] = [];
  for (const { id, label, required } of questions) {
    const answer = Object.hasOwn(given, id) ? given[id].trim() : "";
    if (answer.length > MAX_ANSWER_LENGTH) return { ok: false, questionId: id, message: `At most ${MAX_ANSWER_LENGTH} characters` };
    if (answer) answers.push({ question: label, answer });
    else if (required) return { ok: false, questionId: id, message: "Please answer this question" };
  }
  return { ok: true, answers };
}
