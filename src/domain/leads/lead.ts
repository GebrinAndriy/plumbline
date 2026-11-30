import type { LeadAnswer } from "../catalog/customer-question";
import type { Money, Quote, QuoteInput } from "../pricing/types";
import type { CalendarDay } from "./follow-up";
import type { LeadSearch } from "./lead-search";
import { LEAD_STATUSES, type LeadStatus } from "./lead-status";

export const MAX_LEAD_ITEMS = 10;

// GDPR storage limitation: a request nobody has touched for this long is deleted.
export const LEAD_RETENTION_MONTHS = 24;

export function leadRetentionCutoff(now: Date): Date {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - LEAD_RETENTION_MONTHS);
  return cutoff;
}

// One line of a request: a service, what the customer entered for it and the price quoted for it.
export type LeadItem = {
  // Null once the service is deleted; the name and quote stay as the customer saw them.
  serviceId: string | null;
  serviceName: string;
  input: QuoteInput;
  quote: Quote;
};

export type Lead = {
  id: string;
  businessId: string;
  customerName: string;
  phone: string;
  comment: string | null;
  answers: LeadAnswer[];
  items: LeadItem[];
  total: Money;
  status: LeadStatus;
  // The day the owner means to get back to the customer; null when none is set.
  followUpOn: CalendarDay | null;
  createdAt: Date;
};

export const itemsTotal = (items: readonly LeadItem[]): Money => items.reduce((sum, item) => sum + item.quote.total, 0);

export type StatusChange = { from: LeadStatus; to: LeadStatus; at: Date };

export const MAX_NOTE_LENGTH = 1000;

export type LeadNote = { id: string; body: string; createdAt: Date };

// What the morning message needs about one call back.
export type DueCall = { leadId: string; customerName: string; phone: string; followUpOn: CalendarDay };

export type DueCallsForChat = { chatId: string; calls: DueCall[] };

export type LeadWithHistory = { lead: Lead; history: StatusChange[]; notes: LeadNote[] };

export type StatusTotals = Record<LeadStatus, { count: number; total: Money }>;

export const emptyStatusTotals = (): StatusTotals =>
  Object.fromEntries(LEAD_STATUSES.map((status) => [status, { count: 0, total: 0 }])) as StatusTotals;

export type NewLead = {
  businessId: string;
  customerName: string;
  phone: string;
  comment?: string;
  answers?: LeadAnswer[];
  items: LeadItem[];
  idempotencyKey: string;
};

export class LeadConflictError extends Error {
  constructor() {
    super("Lead was changed by someone else, reload and try again");
    this.name = "LeadConflictError";
  }
}

export interface LeadRepository {
  /** Returns the existing lead when the idempotency key was already used. */
  create(lead: NewLead): Promise<{ lead: Lead; created: boolean }>;
  listByBusiness(
    businessId: string,
    // dueBy: only open leads whose follow-up day is on or before it, most overdue first.
    options?: { status?: LeadStatus; search?: LeadSearch; dueBy?: CalendarDay; limit?: number; offset?: number },
  ): Promise<Lead[]>;
  /** Null for an unknown id or a lead of another business, so a link cannot reveal it exists. */
  findWithHistory(businessId: string, leadId: string): Promise<LeadWithHistory | null>;
  /** Null when the lead does not exist or belongs to another business. */
  addNote(businessId: string, leadId: string, body: string, at: Date): Promise<LeadNote | null>;
  removeNote(businessId: string, noteId: string): Promise<void>;
  /** Removes the lead with its notes and history for good; false when it is not this business's lead. */
  deleteLead(businessId: string, leadId: string): Promise<boolean>;
  /** Deletes leads with no status change, note or follow-up day after the cutoff; returns how many. */
  deleteInactiveBefore(cutoff: Date): Promise<number>;
  /** False when the lead does not exist or belongs to another business. */
  setFollowUp(businessId: string, leadId: string, on: CalendarDay | null): Promise<boolean>;
  /** For every business with Telegram connected and something due: its chat and the calls, most overdue first. */
  listDueCallsByChat(dueBy: CalendarDay): Promise<DueCallsForChat[]>;
  /** Open leads whose follow-up day is on or before the given day. */
  countDue(businessId: string, dueBy: CalendarDay): Promise<number>;
  /** Counts and sums every lead of the business, not just one page of them. */
  summarizeByStatus(businessId: string): Promise<StatusTotals>;
  /** Throws LeadConflictError if the lead's status changed since it was read. */
  saveTransition(businessId: string, leadId: string, change: StatusChange): Promise<void>;
}
