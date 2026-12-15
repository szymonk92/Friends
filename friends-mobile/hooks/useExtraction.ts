import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getCurrentUserId } from '@/lib/db';
import {
  approveExtraction,
  extractStory,
  type StoryExtractionInput,
} from '@/lib/ai/story-extraction';

const refresh = (queryClient: QueryClient) => {
  for (const key of ['stories', 'story', 'people', 'relations', 'pending-extractions', 'story-extractions']) {
    queryClient.invalidateQueries({ queryKey: [key] });
  }
};

/** Extract people and facts from a saved story. See `lib/ai/story-extraction.ts`. */
export function useExtractStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: StoryExtractionInput) => extractStory(await getCurrentUserId(), input),
    onSuccess: () => refresh(queryClient),
  });
}

type ApproveInput = { extractionId: string } & NonNullable<Parameters<typeof approveExtraction>[2]>;

/** Approve a review item: as is, edited, or replacing the fact it conflicts with. */
export function useApprovePendingExtraction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ extractionId, ...opts }: ApproveInput) =>
      approveExtraction(await getCurrentUserId(), extractionId, opts),
    onSuccess: () => refresh(queryClient),
  });
}
