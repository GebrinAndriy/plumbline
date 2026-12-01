"use client";

import Link from "next/link";
import { PrimaryButton } from "@/components/primary-button";
import { useFormSubmit } from "@/components/use-form-submit";
import { confirmSignUpAction, type ConfirmFormState } from "../actions";

const INITIAL: ConfirmFormState = {};

const FAILURES = {
  invalid: { text: "This link has expired or was already used.", href: "/sign-up", action: "Sign up again" },
  email_taken: { text: "This email already has an account.", href: "/sign-in", action: "Sign in" },
} as const;

// A button, not a confirm-on-open link: mail scanners open links in emails and would use it up.
export function ConfirmEmailForm({ token }: { token: string }) {
  const { state, onSubmit, pending } = useFormSubmit(() => confirmSignUpAction(token), INITIAL);
  const failure = state.failed && FAILURES[state.failed];
  return (
    <form method="post" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {failure ? (
        <p role="alert" className="animate-shake text-sm text-error">
          {failure.text}{" "}
          <Link href={failure.href} className="font-semibold underline underline-offset-4">
            {failure.action}
          </Link>
        </p>
      ) : (
        <PrimaryButton type="submit" disabled={pending}>
          {pending ? "Creating your business…" : "Confirm and open my dashboard"}
        </PrimaryButton>
      )}
    </form>
  );
}
