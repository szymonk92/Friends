import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { pendingExtractions, relations } from '@/lib/db/schema';
import { HAS_IMPORTANT_DATE } from '@/lib/constants/relations';
import { sameText } from '@/lib/utils/text';

// A gift idea is a WANTS fact with its own data (bought, given), so it is not a copy of a plain wish.
const key = (r: { subjectId: string; relationType: string; objectLabel: string; category: string | null }) =>
  [r.subjectId, r.relationType, sameText(r.objectLabel), r.category === 'gift_idea'].join('|');

/**
 * The old extraction could save one fact twice. Keeps the oldest of each identical fact and
 * moves the copies to the trash (deletedAt), so it is reversible; copies waiting for review
 * are marked rejected. Important dates are left alone: the same name can have different dates.
 */
export function removeDuplicateFacts(userId: string): { facts: number; pending: number } {
  return db.transaction((tx) => {
    const all = tx
      .select()
      .from(relations)
      .where(and(eq(relations.userId, userId), isNull(relations.deletedAt)))
      .all()
      .filter((r) => r.relationType !== HAS_IMPORTANT_DATE)
      .sort((a, b) => +(a.createdAt ?? 0) - +(b.createdAt ?? 0) || a.id.localeCompare(b.id));
    const seen = new Set<string>();
    const extra: string[] = [];
    for (const r of all) {
      const k = `${key(r)}|${r.status}`;
      if (seen.has(k)) extra.push(r.id);
      else seen.add(k);
    }
    if (extra.length) {
      tx.update(relations)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(inArray(relations.id, extra))
        .run();
    }

    const queued = tx
      .select()
      .from(pendingExtractions)
      .where(and(eq(pendingExtractions.userId, userId), eq(pendingExtractions.reviewStatus, 'pending')))
      .all()
      .sort((a, b) => +(a.createdAt ?? 0) - +(b.createdAt ?? 0) || a.id.localeCompare(b.id));
    const seenPending = new Set<string>();
    const extraPending: string[] = [];
    for (const p of queued) {
      const k = `${key(p)}|${p.status}`;
      if (seenPending.has(k)) extraPending.push(p.id);
      else seenPending.add(k);
    }
    if (extraPending.length) {
      tx.update(pendingExtractions)
        .set({ reviewStatus: 'rejected', reviewedAt: new Date(), updatedAt: new Date() })
        .where(inArray(pendingExtractions.id, extraPending))
        .run();
    }
    return { facts: extra.length, pending: extraPending.length };
  });
}
