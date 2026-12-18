import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { activePeople } from '@/lib/db/filters';
import { people, pendingExtractions, relations, stories } from '@/lib/db/schema';
import { sameText as norm } from '@/lib/utils/text';
import { tr } from '@/lib/i18n/labels';
import type { AIServiceConfig } from './ai-service';
import {
  extractRelationsFromStorySession,
  shouldAutoAccept,
  type AmbiguousMatch,
  type ExtractedRelation,
  type ExtractionResult,
} from './extraction';

export interface StoryExtractionInput {
  storyId: string;
  config: AIServiceConfig;
  taggedPersonIds?: string[];
  forceNewNames?: string[];
  /** Ambiguous names the user already answered (linked, new or ignored): don't ask again. */
  resolvedNames?: string[];
  /** Run a story that was already processed again, e.g. after editing it. Known facts are skipped. */
  redo?: boolean;
}

export interface StoryExtractionOutcome {
  /** Not empty = nothing was saved yet; resolve these and run again. */
  ambiguousMatches: AmbiguousMatch[];
  newPeople: number;
  newRelations: number;
  pendingReview: number;
  conflicts: number;
  result: ExtractionResult;
}

const factKey = (subjectId: string, r: { relationType: string; objectLabel: string }) =>
  [subjectId, r.relationType, norm(r.objectLabel)].join('|');

/** The one path from a saved story to people and facts. Used by every screen. */
export async function extractStory(
  userId: string,
  input: StoryExtractionInput
): Promise<StoryExtractionOutcome> {
  const [story] = await db
    .select()
    .from(stories)
    .where(and(eq(stories.id, input.storyId), eq(stories.userId, userId)));
  if (!story) throw new Error('Story not found');
  if (story.aiProcessed && !input.redo) throw new Error(tr('errors.alreadyExtracted', 'This story was already processed.'));

  const everyone = await db
    .select({ id: people.id, name: people.name, nickname: people.nickname })
    .from(people)
    .where(activePeople(userId));
  const facts = await db
    .select({
      id: relations.id,
      relationType: relations.relationType,
      objectLabel: relations.objectLabel,
      subjectId: relations.subjectId,
    })
    .from(relations)
    .where(and(eq(relations.userId, userId), isNull(relations.deletedAt)));

  const tagged = input.taggedPersonIds ?? [];
  const forceNew = input.forceNewNames ?? [];
  const result = await extractRelationsFromStorySession(
    story.content,
    everyone,
    input.config,
    facts,
    everyone.filter((p) => tagged.includes(p.id)),
    forceNew
  );

  // Ask before writing anything: a second run would save every fact twice.
  const answered = new Set([...(input.resolvedNames ?? []), ...forceNew].map(norm));
  const ambiguousMatches = result.ambiguousMatches.filter(
    (m) => !answered.has(norm(m.nameInStory)) && !m.possibleMatches.some((p) => tagged.includes(p.id))
  );
  if (ambiguousMatches.length > 0) {
    return { ambiguousMatches, newPeople: 0, newRelations: 0, pendingReview: 0, conflicts: 0, result };
  }

  return { ambiguousMatches, ...saveExtraction(userId, story, result, forceNew, input.redo === true), result };
}

/** All or nothing: people, facts, review queue and the story's "processed" flag. */
function saveExtraction(
  userId: string,
  story: { id: string; content: string },
  result: ExtractionResult,
  forceNew: string[],
  redo: boolean
) {
  const forced = new Set(forceNew.map(norm));
  const isForcedNew = (name: string) =>
    forced.has(norm(name)) || norm(story.content).includes(`@+${norm(name)}`);

  return db.transaction((tx) => {
    const [current] = tx
      .select({ done: stories.aiProcessed })
      .from(stories)
      .where(eq(stories.id, story.id))
      .all();
    if (current?.done && !redo) throw new Error(tr('errors.alreadyExtracted', 'This story was already processed.'));

    const known = tx.select().from(people).where(activePeople(userId)).all();
    const byId = new Map(known.map((p) => [p.id, p]));
    const idByName = new Map(known.map((p) => [norm(p.name), p.id]));
    const realId = new Map<string, string>(); // id used by the model -> id in the database
    let newPeople = 0;

    for (const person of result.people) {
      const createAnyway = person.isNew && isForcedNew(person.name);
      const existingId =
        !person.isNew && byId.has(person.id)
          ? person.id
          : createAnyway
            ? undefined
            : idByName.get(norm(person.name));

      if (existingId) {
        // A repeat run must not count the same story as another mention.
        if (!redo && ![...realId.values()].includes(existingId)) {
          const mentionCount = (byId.get(existingId)?.mentionCount ?? 0) + 1;
          tx.update(people)
            .set({ mentionCount, updatedAt: new Date() })
            .where(eq(people.id, existingId))
            .run();
        }
        realId.set(person.id, existingId);
        continue;
      }

      // Names are unique: a deliberate second Anna becomes "Anna (2)".
      let name = person.name;
      for (let n = 2; idByName.has(norm(name)); n++) name = `${person.name} (${n})`;
      const created = tx
        .insert(people)
        .values({
          userId,
          name,
          personType: person.personType,
          addedBy: 'ai_extraction',
          dataCompleteness: 'minimal',
          status: 'active',
          mentionCount: 1,
          extractionContext: JSON.stringify({ storyId: story.id, confidence: person.confidence }),
          potentialDuplicates: byId.has(person.potentialDuplicateOf ?? '')
            ? JSON.stringify([person.potentialDuplicateOf])
            : null,
        })
        .returning()
        .get();
      realId.set(person.id, created.id);
      byId.set(created.id, created);
      idByName.set(norm(name), created.id);
      newPeople++;
    }

    // A fact about someone we can't identify is dropped, never stored without an owner.
    const subjectOf = (r: ExtractedRelation) =>
      realId.get(r.subjectId) ??
      (byId.has(r.subjectId) ? r.subjectId : idByName.get(norm(r.subjectName)));

    const subjectIds = [...byId.keys()];
    const statusByFact = new Map(
      tx
        .select()
        .from(relations)
        .where(
          and(
            eq(relations.userId, userId),
            inArray(relations.subjectId, subjectIds),
            isNull(relations.deletedAt)
          )
        )
        .all()
        .map((r) => [factKey(r.subjectId, r), r.status])
    );
    const queued = new Set(
      tx
        .select()
        .from(pendingExtractions)
        .where(
          and(
            eq(pendingExtractions.userId, userId),
            or(
              eq(pendingExtractions.reviewStatus, 'pending'),
              // What the user already turned down for this story does not come back on a repeat run.
              and(eq(pendingExtractions.reviewStatus, 'rejected'), eq(pendingExtractions.storyId, story.id))
            )
          )
        )
        .all()
        .map((r) => factKey(r.subjectId, r))
    );

    let newRelations = 0;
    let pendingReview = 0;
    let conflicts = 0;

    const columns = (subjectId: string, r: ExtractedRelation) => ({
      userId,
      subjectId,
      relationType: r.relationType,
      objectLabel: r.objectLabel,
      objectType: r.objectType,
      intensity: r.intensity,
      confidence: r.confidence,
      category: r.category,
      metadata: r.metadata ? JSON.stringify(r.metadata) : null,
      status: r.status,
    });
    const queue = (
      subjectId: string,
      r: ExtractedRelation,
      extra: Partial<typeof pendingExtractions.$inferInsert>
    ) => {
      tx.insert(pendingExtractions)
        .values({
          ...columns(subjectId, r),
          storyId: story.id,
          subjectName: byId.get(subjectId)!.name,
          reviewStatus: 'pending',
          ...extra,
        })
        .run();
      queued.add(factKey(subjectId, r));
      pendingReview++;
    };

    // Conflicts first: the model also lists the same fact under `relations`, and it
    // must wait for the user's decision there too.
    for (const conflict of result.conflicts) {
      const subjectId = subjectOf(conflict.newRelation);
      if (!subjectId) continue;
      const key = factKey(subjectId, conflict.newRelation);
      if (queued.has(key) || statusByFact.get(key) === conflict.newRelation.status) continue;
      queue(subjectId, conflict.newRelation, {
        extractionReason: conflict.description,
        isConflict: true,
        conflictType: conflict.type,
        conflictingRelationId: conflict.existingRelationId ?? null,
        conflictDescription: conflict.description,
      });
      conflicts++;
    }

    for (const relation of result.relations) {
      const subjectId = subjectOf(relation);
      if (!subjectId) continue;
      const key = factKey(subjectId, relation);
      if (queued.has(key) || statusByFact.get(key) === relation.status) continue;

      // Same fact with another status ("used to like") changes an existing entry: ask.
      if (shouldAutoAccept(relation) && !statusByFact.has(key)) {
        tx.insert(relations)
          .values({ ...columns(subjectId, relation), source: 'ai_extraction' })
          .run();
        statusByFact.set(key, relation.status);
        newRelations++;
      } else {
        queue(subjectId, relation, {
          extractionReason: `AI confidence: ${(relation.confidence * 100).toFixed(0)}%`,
        });
      }
    }

    tx.update(stories)
      .set({
        aiProcessed: true,
        aiProcessedAt: new Date(),
        extractedData: JSON.stringify(result),
        peopleIds: JSON.stringify([...new Set(realId.values())]),
        updatedAt: new Date(),
      })
      .where(eq(stories.id, story.id))
      .run();

    return { newPeople, newRelations, pendingReview, conflicts };
  });
}

/**
 * Turn a review item into a fact. `replaceOld` retires the fact it conflicts with.
 * Safe to call twice: an item that is no longer pending is left alone.
 */
export function approveExtraction(
  userId: string,
  extractionId: string,
  opts: {
    replaceOld?: boolean;
    edits?: { objectLabel?: string; intensity?: 'weak' | 'medium' | 'strong' };
  } = {}
): void {
  db.transaction((tx) => {
    const [item] = tx
      .select()
      .from(pendingExtractions)
      .where(and(eq(pendingExtractions.id, extractionId), eq(pendingExtractions.userId, userId)))
      .all();
    if (!item) throw new Error('Pending extraction not found');
    if (item.reviewStatus !== 'pending') return;

    if (opts.replaceOld && item.conflictingRelationId) {
      tx.update(relations)
        .set({ status: 'past', validTo: new Date(), updatedAt: new Date() })
        .where(
          and(eq(relations.id, item.conflictingRelationId), eq(relations.userId, userId))
        )
        .run();
    }

    const fact = {
      relationType: item.relationType as ExtractedRelation['relationType'],
      objectLabel: opts.edits?.objectLabel?.trim() || item.objectLabel,
    };
    const status = (item.status ?? 'current') as ExtractedRelation['status'];
    const same = tx
      .select()
      .from(relations)
      .where(
        and(
          eq(relations.userId, userId),
          eq(relations.subjectId, item.subjectId),
          isNull(relations.deletedAt)
        )
      )
      .all()
      .find((r) => factKey(r.subjectId, r) === factKey(item.subjectId, fact));

    if (same) {
      tx.update(relations).set({ status, updatedAt: new Date() }).where(eq(relations.id, same.id)).run();
    } else {
      tx.insert(relations)
        .values({
          userId,
          subjectId: item.subjectId,
          ...fact,
          objectType: item.objectType,
          intensity: opts.edits?.intensity ?? (item.intensity as ExtractedRelation['intensity']),
          confidence: opts.edits ? 1 : item.confidence,
          category: item.category,
          metadata: item.metadata,
          status,
          source: 'ai_extraction',
        })
        .run();
    }

    tx.update(pendingExtractions)
      .set({
        reviewStatus: opts.edits ? 'edited' : 'approved',
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(pendingExtractions.id, extractionId))
      .run();
  });
}
