import type { Lead } from "@/domain/leads/lead";
import type { LeadAlert } from "@/domain/leads/lead-alert";
import type { LeadEventListener } from "@/domain/leads/lead-events";
import { describeLeadItem, serviceNames } from "@/lib/describe-lead-item";
import { formatMoney } from "@/lib/format-money";
import { formatPhone } from "@/lib/format-phone";
import { sendTelegramMessage } from "./telegram-api";

export function leadUrl(appOrigin: string, leadId: string): string {
  return `${appOrigin}/dashboard/leads/${leadId}`;
}

export function leadMessage(lead: Lead, url: string): string {
  const several = lead.items.length > 1;
  return [
    `New request · ${serviceNames(lead.items)}`,
    "",
    lead.customerName,
    formatPhone(lead.phone),
    ...lead.items.map((item) => (several ? `• ${describeLeadItem(item)} — ${formatMoney(item.quote.total)}` : describeLeadItem(item))),
    `Total: ${formatMoney(lead.total)}`,
    ...lead.answers.map(({ question, answer }) => `${question}: ${answer}`),
    lead.comment && `Comment: ${lead.comment}`,
    "",
    `Open the request: ${url}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

export function pauseNotice(appOrigin: string): string {
  return [
    "Many requests have come in during the last hour, which can be spam.",
    "New ones are not sent here until the hour is over. Every request is still saved in your dashboard:",
    `${appOrigin}/dashboard`,
  ].join("\n\n");
}

export function telegramNotifier(
  botToken: string,
  appOrigin: string,
  alertFor: (businessId: string) => Promise<LeadAlert>,
  fetchImpl: typeof fetch = fetch,
): LeadEventListener {
  return {
    async handle({ lead, business }) {
      if (!business.telegramChatId) return;
      const alert = await alertFor(business.id);
      if (alert === "none") return;
      const text = alert === "message" ? leadMessage(lead, leadUrl(appOrigin, lead.id)) : pauseNotice(appOrigin);
      await sendTelegramMessage(botToken, business.telegramChatId, text, fetchImpl);
    },
  };
}
