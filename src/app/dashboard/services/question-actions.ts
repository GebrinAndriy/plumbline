"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { getRepositories } from "@/db/get-repositories";
import { requireOwner } from "@/lib/auth/current-owner";
import type { FieldErrors } from "@/lib/field-errors";
import { parseQuestionsForm } from "./questions-schema";

export type QuestionsFormState = { fieldErrors: FieldErrors; message?: string; saved?: number };

export async function saveQuestionsAction(previous: QuestionsFormState, formData: FormData): Promise<QuestionsFormState> {
  const { business } = await requireOwner();
  if (!business) return { fieldErrors: {}, message: "This account has no business" };

  const parsed = parseQuestionsForm(formData, randomUUID);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors };

  await getRepositories().catalog.setQuestions(business.id, parsed.questions);
  refresh();
  return { fieldErrors: {}, saved: (previous.saved ?? 0) + 1 };
}
