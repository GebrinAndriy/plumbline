import { describe, expect, it } from "vitest";
import { MAX_QUESTION_LENGTH } from "@/domain/catalog/customer-question";
import { parseQuestionsForm, questionField } from "./questions-schema";

const KEPT_ID = "6f1c2b9e-3d4a-4f5b-9c8d-1e2f3a4b5c6d";

function form(rows: { id?: string; label: string; required?: boolean }[]): FormData {
  const data = new FormData();
  rows.forEach((row, index) => {
    data.append(questionField(index, "id"), row.id ?? "");
    data.append(questionField(index, "label"), row.label);
    if (row.required) data.append(questionField(index, "required"), "on");
  });
  return data;
}

const fresh = () => {
  let n = 0;
  return () => `new-${++n}`;
};

describe("parseQuestionsForm", () => {
  it("keeps the id of a saved row, gives new rows one and drops blank rows", () => {
    const result = parseQuestionsForm(
      form([{ id: KEPT_ID, label: "  Your Eircode ", required: true }, { label: "   " }, { label: "Best day for a visit" }]),
      fresh(),
    );
    expect(result).toEqual({
      ok: true,
      questions: [
        { id: KEPT_ID, label: "Your Eircode", required: true },
        { id: "new-1", label: "Best day for a visit", required: false },
      ],
    });
  });

  it("gives a repeated id a fresh one, so a tampered form cannot break the list", () => {
    const result = parseQuestionsForm(form([{ id: KEPT_ID, label: "A" }, { id: KEPT_ID, label: "B" }]), fresh());
    expect(result.ok && result.questions.map((q) => q.id)).toEqual([KEPT_ID, "new-1"]);
  });

  it("points a too long question at its own row", () => {
    const result = parseQuestionsForm(form([{ label: "Fine" }, { label: "x".repeat(MAX_QUESTION_LENGTH + 1) }]), fresh());
    expect(result).toEqual({ ok: false, fieldErrors: { [questionField(1, "label")]: `At most ${MAX_QUESTION_LENGTH} characters` } });
  });

  it("saves an empty list when every row was removed", () => {
    expect(parseQuestionsForm(new FormData(), fresh())).toEqual({ ok: true, questions: [] });
  });
});
