"use client";

import { useState } from "react";
import { inputClass } from "@/components/field";

type PasswordFieldProps = {
  autoComplete: "new-password" | "current-password";
  label?: string;
  hint?: string;
  error?: string;
  // Several password fields on one page need their own name, which is also their id.
  name?: string;
};

export function PasswordField({ autoComplete, label = "Password", hint, error, name = "password" }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label htmlFor={name} className="font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${inputClass} w-full pr-16`}
        />
        <button
          type="button"
          aria-controls={name}
          aria-pressed={visible}
          aria-label="Show password"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 min-w-11 rounded-r-field px-3 text-xs font-semibold text-muted transition-colors hover:bg-surface hover:text-ink"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {error ? (
        <span id={`${name}-error`} className="animate-rise text-error">
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${name}-hint`} className="text-xs text-muted">
            {hint}
          </span>
        )
      )}
    </div>
  );
}
