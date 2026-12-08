import "server-only";
import { after } from "next/server";
import { leadAlert } from "@/domain/leads/lead-alert";
import { notifyAll, type LeadEvent, type LeadEventListener } from "@/domain/leads/lead-events";
import { RATE_LIMITS } from "@/domain/rate-limit/rate-limit";
import { appOrigin } from "@/lib/app-origin";
import { countBySubject } from "@/lib/rate-limit/rate-limiter";
import { telegramNotifier } from "./telegram-notifier";

const policy = RATE_LIMITS.leadMessageByBusiness;
const alertFor = async (businessId: string) => leadAlert(await countBySubject(policy, businessId), policy.limit);

async function listeners(): Promise<LeadEventListener[]> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  return botToken ? [telegramNotifier(botToken, await appOrigin(), alertFor)] : [];
}

// Runs after the response is sent, so a slow Telegram never delays the customer.
export function publishLeadEvent(event: LeadEvent): void {
  after(async () =>
    notifyAll(await listeners(), event, (error) => console.error("Lead notification failed", error)),
  );
}
