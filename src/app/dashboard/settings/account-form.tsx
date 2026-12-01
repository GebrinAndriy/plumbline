"use client";

import { Field } from "@/components/field";
import { PrimaryButton } from "@/components/primary-button";
import { useFormSubmit } from "@/components/use-form-submit";
import { PasswordField } from "../../(auth)/password-field";
import { changeEmailAction, changePasswordAction, type AccountFormState } from "./account-actions";

const INITIAL: AccountFormState = { fieldErrors: {} };

export function AccountForm({ email }: { email: string }) {
  return (
    <section aria-labelledby="account-title" className="flex flex-col gap-5 rounded-card border border-rule bg-surface p-5">
      <div className="flex flex-col gap-1">
        <h2 id="account-title" className="font-serif text-xl font-medium">
          Account
        </h2>
        <p className="text-sm text-muted">
          You sign in as <span className="font-medium text-ink">{email}</span>. Every change asks for your current password.
        </p>
      </div>
      <EmailForm />
      <div aria-hidden className="border-t border-rule" />
      <PasswordForm />
    </section>
  );
}

function EmailForm() {
  const { state, onSubmit, pending } = useFormSubmit(changeEmailAction, INITIAL);
  const errors = state.fieldErrors;
  return (
    // Remounts after a save, which clears the password that was typed.
    <form key={state.saved ?? 0} method="post" onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <h3 className="text-sm font-semibold">Change email</h3>
      <Field label="New email" name="email" type="email" autoComplete="email" error={errors.email} />
      <PasswordField name="emailCurrentPassword" autoComplete="current-password" label="Current password" error={errors.currentPassword} />
      <Result
        state={state}
        pending={pending}
        saved={`Check ${state.sentTo ?? "the new"} inbox and open the link within an hour. Until then you sign in with your current email.`}
      />
      <PrimaryButton type="submit" disabled={pending} className="self-start text-sm">
        {pending ? "Saving…" : "Change email"}
      </PrimaryButton>
    </form>
  );
}

function PasswordForm() {
  const { state, onSubmit, pending } = useFormSubmit(changePasswordAction, INITIAL);
  const errors = state.fieldErrors;
  return (
    <form key={state.saved ?? 0} method="post" onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <h3 className="text-sm font-semibold">Change password</h3>
      <PasswordField name="passwordCurrentPassword" autoComplete="current-password" label="Current password" error={errors.currentPassword} />
      <PasswordField name="newPassword" autoComplete="new-password" label="New password" hint="At least 8 characters" error={errors.newPassword} />
      <Result state={state} pending={pending} saved="Saved. Other devices are signed out." />
      <PrimaryButton type="submit" disabled={pending} className="self-start text-sm">
        {pending ? "Saving…" : "Change password"}
      </PrimaryButton>
    </form>
  );
}

function Result({ state, pending, saved }: { state: AccountFormState; pending: boolean; saved: string }) {
  if (state.message) {
    return (
      <p role="alert" className="animate-shake text-sm text-error">
        {state.message}
      </p>
    );
  }
  return state.saved && !pending ? (
    <p role="status" className="text-sm text-success">
      {saved}
    </p>
  ) : null;
}
