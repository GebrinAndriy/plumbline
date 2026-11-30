import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, isNull, like, lt, lte, notExists, notInArray, or, sum, type SQL } from "drizzle-orm";
import type { LeadSearch } from "@/domain/leads/lead-search";
import { emptyStatusTotals, itemsTotal, LeadConflictError, type DueCall, type Lead, type LeadItem, type LeadRepository } from "@/domain/leads/lead";
import type { Database } from "../database";
import { businesses, leadNotes, leadStatusChanges, leads } from "../schema";
import { isUuid } from "./is-uuid";

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

type LeadRow = typeof leads.$inferSelect;

export function createDrizzleLeadRepository(db: Database): LeadRepository {
  return {
    async create(lead) {
      const [inserted] = await db
        .insert(leads)
        .values({
          businessId: lead.businessId,
          customerName: lead.customerName,
          phone: lead.phone,
          comment: lead.comment ?? null,
          answers: lead.answers ?? [],
          items: lead.items,
          ...legacyColumns(lead.items),
          total: itemsTotal(lead.items),
          idempotencyKey: lead.idempotencyKey,
        })
        .onConflictDoNothing({ target: leads.idempotencyKey })
        .returning();

      if (inserted) {
        return { lead: toLead(inserted), created: true };
      }

      const [existing] = await db
        .select()
        .from(leads)
        .where(eq(leads.idempotencyKey, lead.idempotencyKey))
        .limit(1);
      if (!existing || existing.businessId !== lead.businessId) {
        throw new Error("Idempotency key is already used by another business");
      }
      return { lead: toLead(existing), created: false };
    },

    async listByBusiness(businessId, options = {}) {
      if (!isUuid(businessId)) return [];
      const limit = Math.min(options.limit ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
      const filters = [eq(leads.businessId, businessId)];
      if (options.status) filters.push(eq(leads.status, options.status));
      if (options.search) filters.push(matchesSearch(options.search));
      if (options.dueBy) filters.push(isDue(options.dueBy));

      const rows = await db
        .select()
        .from(leads)
        .where(and(...filters))
        // The id breaks ties, so a page boundary never repeats or skips a lead.
        .orderBy(...(options.dueBy ? [asc(leads.followUpOn)] : []), desc(leads.createdAt), desc(leads.id))
        .limit(limit)
        .offset(Math.max(0, options.offset ?? 0));

      return rows.map(toLead);
    },

    async findWithHistory(businessId, leadId) {
      if (!isUuid(businessId) || !isUuid(leadId)) return null;
      const [row] = await db
        .select()
        .from(leads)
        .where(and(eq(leads.id, leadId), eq(leads.businessId, businessId)))
        .limit(1);
      if (!row) return null;

      const [changes, notes] = await Promise.all([
        db
          .select()
          .from(leadStatusChanges)
          .where(eq(leadStatusChanges.leadId, leadId))
          .orderBy(asc(leadStatusChanges.at), asc(leadStatusChanges.id)),
        db
          .select({ id: leadNotes.id, body: leadNotes.body, createdAt: leadNotes.createdAt })
          .from(leadNotes)
          .where(eq(leadNotes.leadId, leadId))
          .orderBy(desc(leadNotes.createdAt), desc(leadNotes.id)),
      ]);
      return {
        lead: toLead(row),
        history: changes.map((change) => ({ from: change.fromStatus, to: change.toStatus, at: change.at })),
        notes,
      };
    },

    async addNote(businessId, leadId, body, at) {
      if (!isUuid(businessId) || !isUuid(leadId)) return null;
      const [own] = await db
        .select({ id: leads.id })
        .from(leads)
        .where(and(eq(leads.id, leadId), eq(leads.businessId, businessId)))
        .limit(1);
      if (!own) return null;
      const [note] = await db
        .insert(leadNotes)
        .values({ leadId, body, createdAt: at })
        .returning({ id: leadNotes.id, body: leadNotes.body, createdAt: leadNotes.createdAt });
      return note;
    },

    async setFollowUp(businessId, leadId, on) {
      if (!isUuid(businessId) || !isUuid(leadId)) return false;
      const rows = await db
        .update(leads)
        .set({ followUpOn: on })
        .where(and(eq(leads.id, leadId), eq(leads.businessId, businessId)))
        .returning({ id: leads.id });
      return rows.length > 0;
    },

    // Scoped by business in the same statement, so a guessed note id of another owner deletes nothing.
    async removeNote(businessId, noteId) {
      if (!isUuid(businessId) || !isUuid(noteId)) return;
      const ownLeads = db.select({ id: leads.id }).from(leads).where(eq(leads.businessId, businessId));
      await db.delete(leadNotes).where(and(eq(leadNotes.id, noteId), inArray(leadNotes.leadId, ownLeads)));
    },

    async deleteLead(businessId, leadId) {
      if (!isUuid(businessId) || !isUuid(leadId)) return false;
      // Notes and status history go with it through ON DELETE CASCADE.
      const deleted = await db
        .delete(leads)
        .where(and(eq(leads.id, leadId), eq(leads.businessId, businessId)))
        .returning({ id: leads.id });
      return deleted.length > 0;
    },

    async deleteInactiveBefore(cutoff) {
      const day = cutoff.toISOString().slice(0, 10);
      const recentNote = db
        .select({ id: leadNotes.id })
        .from(leadNotes)
        .where(and(eq(leadNotes.leadId, leads.id), gte(leadNotes.createdAt, cutoff)));
      const deleted = await db
        .delete(leads)
        .where(
          and(
            lt(leads.updatedAt, cutoff),
            or(isNull(leads.followUpOn), lt(leads.followUpOn, day)),
            notExists(recentNote),
          ),
        )
        .returning({ id: leads.id });
      return deleted.length;
    },

    async listDueCallsByChat(dueBy) {
      const rows = await db
        .select({
          chatId: businesses.telegramChatId,
          leadId: leads.id,
          customerName: leads.customerName,
          phone: leads.phone,
          followUpOn: leads.followUpOn,
        })
        .from(leads)
        .innerJoin(businesses, eq(businesses.id, leads.businessId))
        .where(and(isNotNull(businesses.telegramChatId), isDue(dueBy)))
        .orderBy(asc(businesses.id), asc(leads.followUpOn), asc(leads.createdAt));

      const byChat = new Map<string, DueCall[]>();
      for (const { chatId, leadId, customerName, phone, followUpOn } of rows) {
        // Both are non-null by the WHERE clause; the select types cannot know that.
        if (!chatId || !followUpOn) continue;
        byChat.set(chatId, [...(byChat.get(chatId) ?? []), { leadId, customerName, phone, followUpOn }]);
      }
      return [...byChat].map(([chatId, calls]) => ({ chatId, calls }));
    },

    async countDue(businessId, dueBy) {
      if (!isUuid(businessId)) return 0;
      const [row] = await db.select({ n: count() }).from(leads).where(and(eq(leads.businessId, businessId), isDue(dueBy)));
      return row.n;
    },

    async summarizeByStatus(businessId) {
      const totals = emptyStatusTotals();
      if (!isUuid(businessId)) return totals;
      const rows = await db
        .select({ status: leads.status, count: count(), total: sum(leads.total).mapWith(Number) })
        .from(leads)
        .where(eq(leads.businessId, businessId))
        .groupBy(leads.status);
      for (const row of rows) totals[row.status] = { count: row.count, total: row.total ?? 0 };
      return totals;
    },

    async saveTransition(businessId, leadId, change) {
      await db.transaction(async (tx) => {
        // Compare-and-set on the old status: two managers clicking at once cannot both win.
        const updated = await tx
          .update(leads)
          .set({ status: change.to, updatedAt: change.at })
          .where(
            and(
              eq(leads.id, leadId),
              eq(leads.businessId, businessId),
              eq(leads.status, change.from),
            ),
          )
          .returning({ id: leads.id });

        if (updated.length === 0) {
          throw new LeadConflictError();
        }

        await tx.insert(leadStatusChanges).values({
          leadId,
          fromStatus: change.from,
          toStatus: change.to,
          at: change.at,
        });
      });
    },
  };
}

// A won or lost request needs no call back, whatever day was set on it before.
function isDue(day: string): SQL {
  return and(isNotNull(leads.followUpOn), lte(leads.followUpOn, day), notInArray(leads.status, ["won", "lost"])) as SQL;
}

function matchesSearch({ text, phoneDigits }: LeadSearch): SQL {
  const byName = ilike(leads.customerName, `%${escapeLike(text)}%`);
  return phoneDigits ? (or(byName, like(leads.phone, `%${phoneDigits}%`)) as SQL) : byName;
}

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

// The first item, with every line of the request in its quote: what code written for one service reads.
function legacyColumns(items: LeadItem[]) {
  const [first] = items;
  return {
    serviceId: first.serviceId,
    input: first.input,
    quote: { lines: items.flatMap((item) => item.quote.lines), total: itemsTotal(items) },
  };
}

// Leads saved before the items column have one service, kept in the legacy columns.
function itemsOf(row: LeadRow): LeadItem[] {
  if (row.items.length > 0) return row.items;
  return [{ serviceId: row.serviceId, serviceName: row.quote.lines[0]?.label ?? "", input: row.input, quote: row.quote }];
}

function toLead(row: LeadRow): Lead {
  return {
    id: row.id,
    businessId: row.businessId,
    customerName: row.customerName,
    phone: row.phone,
    comment: row.comment,
    answers: row.answers,
    items: itemsOf(row),
    total: row.total,
    status: row.status,
    followUpOn: row.followUpOn,
    createdAt: row.createdAt,
  };
}
