import { z } from "zod";
import { MAX_QUESTIONS, MAX_QUESTION_LENGTH, type CustomerQuestion } from "@/domain/catalog/customer-question";
import type { FieldErrors } from "@/lib/field-errors";

const rowSchema = z.object({
  id: z.uuid().optional(),
  label: z.string().trim().max(MAX_QUESTION_LENGTH, `At most ${MAX_QUESTION_LENGTH} characters`),
  required: z.boolean(),
});

export const questionField = (index: number, part: "id" | "label" | "required") => `question.${index}.${part}`;

export type ParsedQuestions = { ok: true; questions: CustomerQuestion[] } | { ok: false; fieldErrors: FieldErrors };

// Rows are numbered fields, so a plain form post carries them; a row left blank is dropped.
export function parseQuestionsForm(formData: FormData, newId: () => string): ParsedQuestions {
  const fieldErrors: FieldErrors = {};
  const questions: CustomerQuestion[] = [];
  const ids = new Set<string>();
  for (let index = 0; index < MAX_QUESTIONS; index++) {
    const label = formData.get(questionField(index, "label"));
    if (label === null) continue;
    const parsed = rowSchema.safeParse({
      id: formData.get(questionField(index, "id")) || undefined,
      label,
      required: formData.get(questionField(index, "required")) === "on",
    });
    if (!parsed.success) {
      fieldErrors[questionField(index, "label")] = parsed.error.issues[0].message;
      continue;
    }
    if (!parsed.data.label) continue;
    // A row keeps its id across saves; a new or repeated one gets a fresh id.
    const id = parsed.data.id && !ids.has(parsed.data.id) ? parsed.data.id : newId();
    ids.add(id);
    questions.push({ id, label: parsed.data.label, required: parsed.data.required });
  }
  return Object.keys(fieldErrors).length > 0 ? { ok: false, fieldErrors } : { ok: true, questions };
}
