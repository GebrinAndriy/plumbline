import { describe, expect, it, vi } from "vitest";
import type { DueCall } from "@/domain/leads/lead";
import { followUpDigest, sendFollowUpDigests } from "./follow-up-digest";

const ORIGIN = "https://plumbline.test";
const call = (customerName: string, followUpOn: string): DueCall => ({ leadId: customerName, customerName, phone: "+353871234567", followUpOn });

describe("followUpDigest", () => {
  it("lists the calls, marks overdue ones and links to the Due today list", () => {
    expect(followUpDigest([call("Niamh", "2026-11-27"), call("Ciara", "2026-11-29")], "2026-11-29", `${ORIGIN}/dashboard?due=1`).split("\n")).toEqual([
      "Calls for today · 2",
      "",
      "• Niamh · +353 87 123 4567 · overdue since Fri 27 Nov",
      "• Ciara · +353 87 123 4567",
      "",
      "Open the list: https://plumbline.test/dashboard?due=1",
    ]);
  });

  it("keeps a long list short enough for one Telegram message", () => {
    const calls = Array.from({ length: 25 }, (_, i) => call(`Customer ${i}`, "2026-11-29"));
    const text = followUpDigest(calls, "2026-11-29", ORIGIN);
    expect(text).toContain("Calls for today · 25");
    expect(text).toContain("…and 5 more");
    expect(text.split("\n").filter((line) => line.startsWith("•"))).toHaveLength(20);
  });
});

describe("sendFollowUpDigests", () => {
  it("sends one message per chat and carries on when one chat fails", async () => {
    const sent: string[] = [];
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await sendFollowUpDigests(
      {
        leads: {
          listDueCallsByChat: async () => [
            { chatId: "blocked", calls: [call("A", "2026-11-29")] },
            { chatId: "ok", calls: [call("B", "2026-11-29")] },
          ],
        },
        send: async (chatId) => {
          if (chatId === "blocked") throw new Error("Forbidden: bot was blocked by the user");
          sent.push(chatId);
        },
      },
      "2026-11-29",
      ORIGIN,
    );
    expect(result).toEqual({ sent: 1, failed: 1 });
    expect(sent).toEqual(["ok"]);
    errors.mockRestore();
  });
});
