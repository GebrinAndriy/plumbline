import { getRepositories } from "@/db/get-repositories";
import { appOrigin } from "@/lib/app-origin";
import { todayInMarket } from "@/lib/calendar-day";
import { isAuthorizedCron } from "@/lib/cron/cron-auth";
import { sendFollowUpDigests } from "@/lib/notifications/follow-up-digest";
import { sendTelegramMessage } from "@/lib/notifications/telegram-api";

// Runs each morning: every business with Telegram connected gets the list of calls due today.
export async function GET(request: Request) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return Response.json({ sent: 0, failed: 0, skipped: "TELEGRAM_BOT_TOKEN is not set" });

  const result = await sendFollowUpDigests(
    { leads: getRepositories().leads, send: (chatId, text) => sendTelegramMessage(botToken, chatId, text) },
    todayInMarket(),
    await appOrigin(),
  );
  return Response.json(result);
}
