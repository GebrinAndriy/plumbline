"use server";

import { refresh } from "next/cache";
import { getRepositories } from "@/db/get-repositories";
import { submitLead } from "@/domain/leads/submit-lead";
import type { Money } from "@/domain/pricing/types";
import { RATE_LIMITS, retryMessage } from "@/domain/rate-limit/rate-limit";
import { TURNSTILE_RESPONSE_FIELD } from "@/lib/bot-check/turnstile-config";
import { verifyTurnstile } from "@/lib/bot-check/verify-turnstile";
import type { FieldErrors } from "@/lib/field-errors";
import { publishLeadEvent } from "@/lib/notifications/publish-lead-event";
import { limitByIp } from "@/lib/rate-limit/rate-limiter";
import { parseLeadForm } from "./lead-request-schema";

export type LeadFormState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors: FieldErrors }
  | { status: "sent"; total: Money };

export async function submitLeadAction(
  businessSlug: string,
  _previous: LeadFormState,
  formData: FormData,
): Promise<LeadFormState> {
  // Hidden from people with CSS; simple bots fill every field they find.
  if (formData.get("website")) {
    return { status: "sent", total: 0 };
  }

  const parsed = parseLeadForm(formData);
  if (!parsed.ok) {
    return { status: "error", message: parsed.message, fieldErrors: parsed.fieldErrors };
  }

  // After the field check, so a typo does not use up the one-time token.
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const token = formData.get(TURNSTILE_RESPONSE_FIELD);
  if (secret && !(await verifyTurnstile(typeof token === "string" ? token : null, secret))) {
    return { status: "error", message: "We could not check that you are not a robot. Wait a moment and send again.", fieldErrors: {} };
  }

  try {
    const limit = await limitByIp(RATE_LIMITS.leadByIp);
    if (!limit.allowed) {
      return { status: "error", message: retryMessage(limit.retryAfterMs), fieldErrors: {} };
    }

    const result = await submitLead(
      { ...getRepositories(), publish: publishLeadEvent },
      businessSlug,
      parsed.request,
    );
    if (!result.ok) {
      // The owner may have changed the service meanwhile; reload it so the form shows what is offered now.
      refresh();
      return result.field
        ? { status: "error", fieldErrors: { [result.field]: result.message } }
        : { status: "error", message: result.message, fieldErrors: {} };
    }
    return { status: "sent", total: result.total };
  } catch (error) {
    console.error("Failed to submit lead", error);
    return {
      status: "error",
      message: "Something went wrong on our side, please try again",
      fieldErrors: {},
    };
  }
}
