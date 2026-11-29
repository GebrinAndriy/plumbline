"use client";

import { useState } from "react";
import { useFormSubmit } from "@/components/use-form-submit";
import { PasswordField } from "../../(auth)/password-field";
import { deleteAccountAction, type AccountFormState } from "./account-actions";

const INITIAL: AccountFormState = { fieldErrors: {} };

export function DeleteAccount({ businessName }: { businessName: string }) {
  const [open, setOpen] = useState(false);
  const { state, onSubmit, pending } = useFormSubmit(deleteAccountAction, INITIAL);

  return (
    <section aria-labelledby="delete-title" className="flex flex-col gap-3 rounded-card border border-error/40 p-5">
      <h2 id="delete-title" className="font-serif text-xl font-medium">
        Delete account
      </h2>
      <p className="text-sm text-muted">
        Deletes your account and {businessName}: the page, every service and every request. It cannot be undone.
      </p>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="tap-target self-start text-sm font-semibold text-error underline-offset-4 hover:underline"
        >
          Delete account…
        </button>
      ) : (
        <form method="post" onSubmit={onSubmit} className="flex animate-rise flex-col gap-3" noValidate>
          <PasswordField
            name="deleteCurrentPassword"
            autoComplete="current-password"
            label="Your password, to confirm"
            error={state.fieldErrors.currentPassword}
          />
          {state.message && (
            <p role="alert" className="animate-shake text-sm text-error">
              {state.message}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={pending}
              className="rounded-field bg-error px-4 py-2.5 text-sm font-semibold text-on-accent transition-opacity disabled:opacity-60"
            >
              {pending ? "Deleting…" : "Delete account and business"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="tap-target text-sm font-medium text-muted hover:text-ink">
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
