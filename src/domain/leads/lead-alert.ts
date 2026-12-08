export type LeadAlert = "message" | "pause-notice" | "none";

// Every request is saved and listed on the dashboard; only the Telegram messages about them are capped,
// so a flood of fake requests cannot bury the owner's chat, and the owner is told once when the cap is hit.
export function leadAlert(messagesThisHour: number, limit: number): LeadAlert {
  if (messagesThisHour <= limit) return "message";
  return messagesThisHour === limit + 1 ? "pause-notice" : "none";
}
