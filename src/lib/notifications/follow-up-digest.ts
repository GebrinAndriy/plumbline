import type { CalendarDay } from "@/domain/leads/follow-up";
import type { DueCall, LeadRepository } from "@/domain/leads/lead";
import { formatDay } from "@/lib/calendar-day";
import { formatPhone } from "@/lib/format-phone";

// Telegram cuts a message at 4096 characters; the full list is one tap away anyway.
const MAX_CALLS = 20;

export function followUpDigest(calls: readonly DueCall[], today: CalendarDay, listUrl: string): string {
  const shown = calls.slice(0, MAX_CALLS).map(({ customerName, phone, followUpOn }) => {
    const overdue = followUpOn < today ? ` · overdue since ${formatDay(followUpOn)}` : "";
    return `• ${customerName} · ${formatPhone(phone)}${overdue}`;
  });
  const more = calls.length - shown.length;
  return [
    `Calls for today · ${calls.length}`,
    "",
    ...shown,
    ...(more > 0 ? [`…and ${more} more`] : []),
    "",
    `Open the list: ${listUrl}`,
  ].join("\n");
}

type Deps = { leads: Pick<LeadRepository, "listDueCallsByChat">; send: (chatId: string, text: string) => Promise<void> };

// One chat failing (blocked bot, deleted group) must not stop the messages to the others.
export async function sendFollowUpDigests({ leads, send }: Deps, today: CalendarDay, appOrigin: string) {
  const listUrl = `${appOrigin}/dashboard?due=1`;
  let sent = 0;
  let failed = 0;
  for (const { chatId, calls } of await leads.listDueCallsByChat(today)) {
    try {
      await send(chatId, followUpDigest(calls, today, listUrl));
      sent++;
    } catch (error) {
      failed++;
      console.error("Follow-up digest failed for one chat", error);
    }
  }
  return { sent, failed };
}
