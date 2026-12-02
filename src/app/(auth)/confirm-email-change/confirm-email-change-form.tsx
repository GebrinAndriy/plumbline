"use client";

import Link from "next/link";
import { PrimaryButton } from "@/components/primary-button";
import { useFormSubmit } from "@/components/use-form-submit";
import { confirmEmailChangeAction, type EmailChangeFormState } from "../actions";

const INITIAL: EmailChangeFormState = {};

const FAILURES = {
  invalid: "This link has expired or was already used. Change the email in Settings again to get a new one.",
  email_taken: "Another account started using this email meanwhile, so your email stays as it was.",
} as const;

// A button, not a confirm-on-open link: mail scanners open links in emails and would use it up.
export function ConfirmEmailChangeForm({ token }: { token: string }) {
  const { state, onSubmit, pending } = useFormSubmit(() => confirmEmailChangeAction(token), INITIAL);
  if (state.done) {
    return (
      <div role="status" className="flex animate-rise flex-col gap-2 rounded-card border border-rule bg-surface p-5">
        <p className="font-serif text-xl">Email changed</p>
        <p className="text-muted">
          Sign in with this address from now on. Every other device was signed out.{" "}
          <Link href="/dashboard/settings" className="font-semibold text-ink underline underline-offset-4">
            Open Settings
          </Link>
        </p>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {state.failed ? (
        <p role="alert" className="animate-shake text-sm text-error">
          {FAILURES[state.failed]}
        </p>
      ) : (
        <PrimaryButton type="submit" disabled={pending}>
          {pending ? "Confirming…" : "Confirm new email"}
        </PrimaryButton>
      )}
    </form>
  );
}
