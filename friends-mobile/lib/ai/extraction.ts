import { z } from 'zod';
import { ALLOWED_RELATION_TYPES } from '@/lib/constants/relations';
import { filterRelevantPeople, type KnownPerson } from '@/lib/people/relevant';
import { createSystemPrompt } from './prompts';
import {
  createAISession,
  updateSessionContext,
  callAISession,
  parseExtractionResponse,
  type AIServiceConfig,
  type AIDebugInfo,
} from './ai-service';

/**
 * AI Extraction Service
 * Implements lightweight context strategy from AI_EXTRACTION_STRATEGY.md
 * Supports multiple AI models: Anthropic Claude and Google Gemini
 */

const confidence = z.coerce.number().catch(0.5).transform((n) => Math.min(1, Math.max(0, n)));
const text = z.string().trim().min(1);
const optionalText = z.string().optional().catch(undefined);

const personSchema = z.object({
  id: text,
  name: text,
  isNew: z.boolean().catch(false),
  potentialDuplicateOf: z.string().nullable().catch(null),
  personType: z.enum(['primary', 'mentioned', 'placeholder']).catch('mentioned'),
  confidence,
});

const relationSchema = z.object({
  subjectId: text,
  subjectName: z.string().catch(''),
  relationType: z.string().trim().toUpperCase().pipe(z.enum(ALLOWED_RELATION_TYPES)),
  objectLabel: text,
  objectType: optionalText,
  intensity: z.enum(['weak', 'medium', 'strong']).optional().catch(undefined),
  confidence,
  category: optionalText,
  metadata: z.record(z.string(), z.unknown()).optional().catch(undefined),
  status: z.enum(['current', 'past', 'future', 'aspiration']).catch('current'),
  source: z.string().catch('ai_extraction'),
});

const conflictSchema = z.object({
  type: z.string().catch('logical_implication'),
  description: z.string().catch(''),
  existingRelationId: optionalText,
  newRelation: relationSchema,
});

const ambiguousSchema = z.object({
  nameInStory: text,
  possibleMatches: z
    .array(z.object({ id: text, name: text, reason: z.string().catch('') }))
    .catch([]),
});

type ExtractedPerson = z.infer<typeof personSchema>;
export type ExtractedRelation = z.infer<typeof relationSchema>;
type ExtractionConflict = z.infer<typeof conflictSchema>;
export type AmbiguousMatch = z.infer<typeof ambiguousSchema>;

/** Model output is untrusted: keep the items that fit, drop the rest. */
function keepValid<T extends z.ZodType>(schema: T, items: unknown): z.infer<T>[] {
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    const parsed = schema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

export function validateExtraction(
  raw: unknown
): Pick<ExtractionResult, 'people' | 'relations' | 'conflicts' | 'ambiguousMatches'> {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    people: keepValid(personSchema, r.people),
    relations: keepValid(relationSchema, r.relations),
    conflicts: keepValid(conflictSchema, r.conflicts),
    ambiguousMatches: keepValid(ambiguousSchema, r.ambiguousMatches),
  };
}

export interface KnownRelation {
  id: string;
  relationType: string;
  objectLabel: string;
  subjectId: string;
}

export interface ExtractionResult {
  people: ExtractedPerson[];
  relations: ExtractedRelation[];
  conflicts: ExtractionConflict[];
  rawResponse?: string;
  tokensUsed?: number;
  processingTime?: number;
  debugInfo?: AIDebugInfo;
  ambiguousMatches: AmbiguousMatch[];
}

/**
 * Extract relations from a story using AI with session-based approach
 * This creates/maintains a session for more efficient context management
 */
export async function extractRelationsFromStorySession(
  storyText: string,
  existingPeople: KnownPerson[],
  config: AIServiceConfig,
  existingRelations: KnownRelation[] = [],
  explicitlyTaggedPeople: KnownPerson[] = [],
  forceNewPeople: string[] = []
): Promise<ExtractionResult> {
  const startTime = Date.now();
  const session = createAISession(config, { systemPrompt: createSystemPrompt() });

  // Only the people this story is about (and their facts) leave the device.
  const relevantPeople = [
    ...new Set([...filterRelevantPeople(storyText, existingPeople), ...explicitlyTaggedPeople]),
  ];
  const nameOf = new Map(relevantPeople.map((p) => [p.id, p.name]));
  const relevantRelations = existingRelations.filter((r) => nameOf.has(r.subjectId));

  const contextUpdate = createContextUpdate(
    relevantPeople,
    relevantRelations.map((r) => ({ ...r, subjectName: nameOf.get(r.subjectId)! })),
    explicitlyTaggedPeople,
    forceNewPeople
  );
  updateSessionContext(session.id, contextUpdate);

  // Create the extraction message
  const extractionMessage = `EXTRACT RELATIONS FROM THIS STORY:

"${storyText}"

Please analyze this story and extract people, their relationships, and any conflicts with existing data. Respond with JSON only.`;

  try {
    // Call AI with session
    const {
      response: rawResponse,
      tokensUsed,
      debugInfo,
    } = await callAISession(session.id, extractionMessage, config);

    // Attach the contextUpdate to debugInfo so it is persisted and visible in UIs
    if (debugInfo) {
      debugInfo.contextUpdate = contextUpdate;
    }

    // Parse JSON response
    const parsed = validateExtraction(parseExtractionResponse(rawResponse));

    return {
      ...parsed,
      // The model sees short refs (r1, r2…); turn them back into real ids, drop made-up ones.
      conflicts: parsed.conflicts.map((c) => ({
        ...c,
        existingRelationId:
          relevantRelations[Number(c.existingRelationId?.match(/^r(\d+)$/i)?.[1]) - 1]?.id,
      })),
      rawResponse,
      tokensUsed,
      processingTime: Date.now() - startTime,
      debugInfo,
    };
  } catch (error) {
    console.warn('AI extraction failed');
    throw error;
  }
}

/**
 * Create context update message for session
 */
function createContextUpdate(
  existingPeople: KnownPerson[],
  existingRelations?: Array<{
    relationType: string;
    objectLabel: string;
    subjectId: string;
    subjectName: string;
  }>,
  explicitlyTaggedPeople?: Array<{ id: string; name: string }>,
  forceNewPeople?: string[]
): string {
  let update = 'CURRENT DATABASE STATE:\n\n';

  update += 'EXISTING PEOPLE:\n';
  if (existingPeople.length > 0) {
    existingPeople.forEach((person) => {
      const aka = person.nickname ? `, also called ${person.nickname}` : '';
      update += `- ${person.name} (ID: ${person.id}${aka})\n`;
    });
  } else {
    update += 'None yet\n';
  }

  update += '\nEXPLICITLY TAGGED PEOPLE (CONFIRMED PRESENT):\n';
  if (explicitlyTaggedPeople && explicitlyTaggedPeople.length > 0) {
    explicitlyTaggedPeople.forEach((person) => {
      update += `- ${person.name} (ID: ${person.id}) [CONFIRMED PRESENT]\n`;
    });
  } else {
    update += 'None\n';
  }

  update += '\nCONFIRMED NEW PEOPLE (DO NOT LINK TO EXISTING):\n';
  if (forceNewPeople && forceNewPeople.length > 0) {
    forceNewPeople.forEach((name) => {
      update += `- ${name} [CONFIRMED NEW PERSON]\n`;
    });
  } else {
    update += 'None\n';
  }

  update += '\nEXISTING RELATIONS:\n';
  if (existingRelations && existingRelations.length > 0) {
    existingRelations.forEach((relation, i) => {
      update += `- [r${i + 1}] ${relation.subjectName}: ${relation.relationType} "${relation.objectLabel}"\n`;
    });
  } else {
    update += 'None yet\n';
  }

  return update;
}

/**
 * Auto-accept rules based on confidence thresholds
 * From AI_EXTRACTION_STRATEGY.md
 */
export function shouldAutoAccept(relation: { relationType: string; confidence: number }): boolean {
  const { relationType, confidence } = relation;

  // Low-stakes facts — a wrong guess here just needs a swipe to fix later
  const safeRelations = ['LIKES', 'DISLIKES', 'DOES', 'HAS', 'CAN', 'WANTS', 'KNOWS'];
  if (safeRelations.includes(relationType) && confidence >= 0.85) {
    return true;
  }

  // Higher-stakes facts — identity/belief (IS absorbed BELIEVES), residence,
  // one-off events, health struggles, and hard constraints (AVOIDS absorbed
  // allergy/medical-rule facts). Extra scrutiny before writing these.
  const sensitiveRelations = ['IS', 'LIVES_IN', 'DID', 'AVOIDS', 'STRUGGLES_WITH'];
  if (sensitiveRelations.includes(relationType) && confidence >= 0.9) {
    return true;
  }

  return false;
}
