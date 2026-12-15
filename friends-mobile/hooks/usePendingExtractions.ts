import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { db, getCurrentUserId } from '@/lib/db';
import { pendingExtractions, people, stories } from '@/lib/db/schema';
import { eq, and, inArray, isNull, or } from 'drizzle-orm';
import { activePeople } from '@/lib/db/filters';

/** Pending rows whose person and story still exist (soft deletes don't cascade). */
const livePending = (userId: string) =>
  and(
    eq(pendingExtractions.userId, userId),
    eq(pendingExtractions.reviewStatus, 'pending'),
    inArray(pendingExtractions.subjectId, db.select({ id: people.id }).from(people).where(activePeople(userId))),
    or(
      isNull(pendingExtractions.storyId),
      inArray(pendingExtractions.storyId, db.select({ id: stories.id }).from(stories).where(isNull(stories.deletedAt)))
    )
  );

/**
 * Hook to get all pending extractions for the current user
 */
export function usePendingExtractions() {
  return useQuery({
    queryKey: ['pending-extractions'],
    queryFn: async () => {
      const userId = await getCurrentUserId();
      const results = await db
        .select()
        .from(pendingExtractions)
        .where(
livePending(userId)
        )
        .orderBy(pendingExtractions.confidence); // Low confidence first (needs most attention)

      return results;
    },
  });
}

/**
 * Hook to reject a pending extraction
 */
export function useRejectPendingExtraction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ extractionId, reason }: { extractionId: string; reason?: string }) => {
      await db
        .update(pendingExtractions)
        .set({
          reviewStatus: 'rejected',
          reviewedAt: new Date(),
          reviewNotes: reason || null,
        })
        .where(eq(pendingExtractions.id, extractionId));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-extractions'] });
      queryClient.invalidateQueries({ queryKey: ['story-extractions'] });
    },
  });
}

/**
 * Hook to get count of pending extractions
 */
export function usePendingExtractionsCount() {
  return useQuery({
    queryKey: ['pending-extractions', 'count'],
    queryFn: async () => {
      const userId = await getCurrentUserId();
      const results = await db
        .select()
        .from(pendingExtractions)
        .where(
livePending(userId)
        );

      return results.length;
    },
  });
}
