"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";
import { TURNSTILE_RESPONSE_FIELD } from "@/lib/bot-check/turnstile-config";

type Turnstile = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const TOKEN_WAIT_MS = 10_000;

// A customer can press Send before the check has finished; waiting here beats an error they must retry.
export async function withBotCheckToken(formData: FormData): Promise<void> {
  if (!SITE_KEY) return;
  const deadline = Date.now() + TOKEN_WAIT_MS;
  while (Date.now() < deadline) {
    const field = document.querySelector<HTMLInputElement>(`input[name="${TURNSTILE_RESPONSE_FIELD}"]`);
    if (field?.value) {
      formData.set(TURNSTILE_RESPONSE_FIELD, field.value);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

// The hidden field catches simple bots for free; Turnstile catches the rest and shows itself only when unsure.
export function BotCheck({ attempt }: { attempt: unknown }) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  function render() {
    if (!SITE_KEY || !container.current || !window.turnstile || widget.current) return;
    widget.current = window.turnstile.render(container.current, { sitekey: SITE_KEY, appearance: "interaction-only", size: "flexible" });
  }

  // A token works once, so every answer from the server needs a fresh one.
  useEffect(() => {
    if (widget.current) window.turnstile?.reset(widget.current);
  }, [attempt]);

  useEffect(() => {
    return () => {
      const id = widget.current;
      widget.current = null;
      if (id) window.turnstile?.remove(id);
    };
  }, []);

  return (
    <>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {SITE_KEY && (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={render} />
          <div ref={container} />
        </>
      )}
    </>
  );
}
