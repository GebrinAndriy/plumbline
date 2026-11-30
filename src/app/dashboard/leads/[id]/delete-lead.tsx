"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { LEAD_RETENTION_MONTHS } from "@/domain/leads/lead";

export function DeleteLead({ customerName, action }: { customerName: string; action: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby="delete-lead-title" className="flex flex-col gap-3 rounded-card border border-error/40 p-5">
      <h2 id="delete-lead-title" className="font-serif text-xl font-medium">
        Delete request
      </h2>
      <p className="text-sm text-muted">
        Removes {customerName}&apos;s name, phone, answers, notes and history for good. Use it when the customer asks you to erase
        their data. It cannot be undone.
      </p>
      <p className="text-sm text-muted">
        Requests with no status change, note or follow-up for {LEAD_RETENTION_MONTHS} months are deleted automatically.
      </p>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="tap-target self-start text-sm font-semibold text-error underline-offset-4 hover:underline"
        >
          Delete request…
        </button>
      ) : (
        <form action={action} className="flex animate-rise flex-wrap items-center gap-4">
          <ConfirmButton />
          <button type="button" autoFocus onClick={() => setOpen(false)} className="tap-target text-sm font-medium text-muted hover:text-ink">
            Keep it
          </button>
        </form>
      )}
    </section>
  );
}

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-field bg-error px-4 py-2.5 text-sm font-semibold text-on-accent transition-opacity disabled:opacity-60"
    >
      {pending ? "Deleting…" : "Delete for good"}
    </button>
  );
}
