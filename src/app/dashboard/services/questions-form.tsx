"use client";

import { useState } from "react";
import { inputClass } from "@/components/field";
import { PrimaryButton } from "@/components/primary-button";
import { useFormSubmit } from "@/components/use-form-submit";
import { MAX_QUESTIONS, MAX_QUESTION_LENGTH, type CustomerQuestion } from "@/domain/catalog/customer-question";
import { saveQuestionsAction, type QuestionsFormState } from "./question-actions";
import { questionField } from "./questions-schema";

const INITIAL: QuestionsFormState = { fieldErrors: {} };

type Row = { key: string; id: string; label: string; required: boolean };

const blankRow = (): Row => ({ key: crypto.randomUUID(), id: "", label: "", required: false });

export function QuestionsForm({ questions }: { questions: CustomerQuestion[] }) {
  const { state, onSubmit, pending } = useFormSubmit(saveQuestionsAction, INITIAL);
  return (
    <section aria-labelledby="questions-title" className="flex flex-col gap-4 rounded-card border border-rule bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="questions-title" className="font-serif text-xl font-medium">
          Questions on your form
        </h2>
        <p className="text-sm text-muted">
          Ask what you need before the visit, such as an Eircode or the best day. They do not change the price.
        </p>
      </div>
      {/* Remounts after a save, so the rows start from what was stored, ids included. */}
      <form key={state.saved ?? 0} method="post" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <QuestionRows initial={questions} errors={state.fieldErrors} />
        {state.message && (
          <p role="alert" className="animate-shake text-sm text-error">
            {state.message}
          </p>
        )}
        {state.saved && !pending && (
          <p role="status" className="text-sm text-success">
            Saved. New requests ask these questions.
          </p>
        )}
        <PrimaryButton type="submit" disabled={pending} className="self-start text-sm">
          {pending ? "Saving…" : "Save questions"}
        </PrimaryButton>
      </form>
    </section>
  );
}

function QuestionRows({ initial, errors }: { initial: CustomerQuestion[]; errors: QuestionsFormState["fieldErrors"] }) {
  const [rows, setRows] = useState<Row[]>(() => initial.map((q) => ({ key: q.id, ...q })));
  const update = (key: string, change: Partial<Row>) => setRows((all) => all.map((row) => (row.key === key ? { ...row, ...change } : row)));

  return (
    <>
      {rows.length === 0 && <p className="text-sm text-muted">No questions yet. The form asks only for a name, phone and comment.</p>}
      <ol className="flex flex-col gap-3">
        {rows.map((row, index) => {
          const error = errors[questionField(index, "label")];
          return (
            <li key={row.key} className="flex flex-col gap-2 rounded-field border border-rule bg-field p-3">
              <input type="hidden" name={questionField(index, "id")} value={row.id} />
              <input
                name={questionField(index, "label")}
                value={row.label}
                onChange={(event) => update(row.key, { label: event.target.value })}
                maxLength={MAX_QUESTION_LENGTH}
                placeholder="Your Eircode"
                aria-label={`Question ${index + 1}`}
                aria-invalid={error ? true : undefined}
                className={inputClass}
              />
              {error && <span className="animate-rise text-sm text-error">{error}</span>}
              <div className="flex items-center justify-between gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name={questionField(index, "required")}
                    checked={row.required}
                    onChange={(event) => update(row.key, { required: event.target.checked })}
                    className="size-4 accent-accent"
                  />
                  Required
                </label>
                <button
                  type="button"
                  onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}
                  className="tap-target text-muted hover:text-error"
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {rows.length < MAX_QUESTIONS && (
        <button
          type="button"
          onClick={() => setRows((all) => [...all, blankRow()])}
          className="tap-target self-start text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          + Add question
        </button>
      )}
    </>
  );
}
