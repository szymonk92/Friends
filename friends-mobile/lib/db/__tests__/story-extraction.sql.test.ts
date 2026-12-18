import { beforeEach, describe, expect, it } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));
const mockCall = jest.fn();
let mockContext = '';
jest.mock('@/lib/ai/ai-service', () => ({
  createAISession: () => ({ id: 's' }),
  updateSessionContext: (_: string, c: string) => {
    mockContext = c;
  },
  callAISession: (...a: unknown[]) => mockCall(...a),
  parseExtractionResponse: (r: string) => JSON.parse(r),
}));

import { approveExtraction, extractStory } from '@/lib/ai/story-extraction';
import { db } from '../index';
import { stories } from '../schema';
import { addPerson, addRelation, freshDb } from './helpers/seed';
import { count, rows } from './helpers/testDb';

const config = { model: 'gemini' as const, apiKey: 'k' };
const aiReplies = (o: object) =>
  mockCall.mockResolvedValue({ response: JSON.stringify(o), debugInfo: {} });
const fact = (subjectId: string, extra: object = {}) => ({
  subjectId, subjectName: 'x', relationType: 'LIKES', objectLabel: 'tea', confidence: 0.95, ...extra,
});

let userId: string;
beforeEach(async () => {
  userId = await freshDb();
});
const addStory = async (content: string, id = 's1') => {
  await db.insert(stories).values({ id, userId, content });
  return id;
};
const names = () => rows("SELECT name FROM people WHERE person_type != 'self' ORDER BY name").map((r) => r.name);

describe('extractStory', () => {
  it('writes nothing until ambiguous names are answered, then saves each fact once', async () => {
    const anna = await addPerson(userId, 'Anna');
    const storyId = await addStory('Anna and Mark');
    aiReplies({
      people: [{ id: anna, name: 'Anna', isNew: false }],
      relations: [fact(anna)],
      ambiguousMatches: [{ nameInStory: 'Mark', possibleMatches: [] }],
    });
    const first = await extractStory(userId, { storyId, config });
    expect(first.ambiguousMatches).toHaveLength(1);
    expect(count('relations')).toBe(0);
    expect(count('stories', 'ai_processed = 1')).toBe(0);

    // The model may ask again about an ignored name: the answer still counts.
    await extractStory(userId, { storyId, config, resolvedNames: ['Mark'] });
    expect(count('relations')).toBe(1);
    await expect(extractStory(userId, { storyId, config })).rejects.toThrow('already');
    expect(count('relations')).toBe(1);
  });

  it('can run again after the story was edited: new facts only, no second mention, rejected stay rejected', async () => {
    const anna = await addPerson(userId, 'Anna');
    const storyId = await addStory('Anna likes tea');
    aiReplies({ people: [{ id: anna, name: 'Anna', isNew: false }], relations: [fact(anna)] });
    await extractStory(userId, { storyId, config });
    expect(rows("SELECT mention_count AS m FROM people WHERE name = 'Anna'")[0].m).toBe(1);

    await db.update(stories).set({ content: 'Anna likes tea and jazz' });
    aiReplies({
      people: [{ id: anna, name: 'Anna', isNew: false }],
      relations: [fact(anna), fact(anna, { objectLabel: 'jazz' }), fact(anna, { objectLabel: 'rum', confidence: 0.7 })],
    });
    const again = await extractStory(userId, { storyId, config, redo: true });
    expect(again).toMatchObject({ newRelations: 1, pendingReview: 1 });
    expect(count('relations')).toBe(2);
    expect(rows("SELECT mention_count AS m FROM people WHERE name = 'Anna'")[0].m).toBe(1);

    const [rum] = rows("SELECT id FROM pending_extractions WHERE object_label = 'rum'");
    rows(`UPDATE pending_extractions SET review_status = 'rejected' WHERE id = '${rum.id}' RETURNING id`);
    const third = await extractStory(userId, { storyId, config, redo: true });
    expect(third).toMatchObject({ newRelations: 0, pendingReview: 0 });
    expect(count('pending_extractions')).toBe(1);
  });

  it('finds people by declined name and nickname, and links instead of creating "Anna (2)"', async () => {
    await addPerson(userId, 'Anna', { nickname: 'Ruda' });
    await addPerson(userId, 'Zofia');
    const storyId = await addStory('Byłem w kinie z Anną');
    aiReplies({ people: [{ id: 'n', name: 'Anna', isNew: true }], relations: [fact('n')] });
    const out = await extractStory(userId, { storyId, config });
    expect(mockContext).toContain('- Anna (ID');
    expect(mockContext).not.toContain('Zofia');
    expect(out.newPeople).toBe(0);
    expect(names()).toEqual(['Anna', 'Zofia']);
  });

  it('creates a second person only when the user asked for one', async () => {
    await addPerson(userId, 'Anna');
    aiReplies({ people: [{ id: 'n', name: 'Anna', isNew: true }], relations: [] });
    await extractStory(userId, { storyId: await addStory('a'), config, forceNewNames: ['anna'] });
    await extractStory(userId, { storyId: await addStory('met @+Anna', 's2'), config });
    expect(names()).toEqual(['Anna', 'Anna (2)', 'Anna (3)']);
  });

  it('never stores a fact without an owner, and drops unknown fact types', async () => {
    const storyId = await addStory('Zed likes tea');
    aiReplies({
      people: [{ id: 'made-up', name: 'Zed', isNew: false }],
      relations: [fact('made-up'), fact('nobody'), fact('made-up', { relationType: 'TRAVEL' }), 'junk'],
    });
    const out = await extractStory(userId, { storyId, config });
    expect(out).toMatchObject({ newPeople: 1, newRelations: 1 });
    expect(count('relations', 'subject_id NOT IN (SELECT id FROM people)')).toBe(0);
  });

  it('sends only facts of people in the story', async () => {
    const anna = await addPerson(userId, 'Anna');
    const zofia = await addPerson(userId, 'Zofia');
    const gone = await addPerson(userId, 'Anna Gone', { deletedAt: new Date() });
    await addRelation(userId, anna, 'LIKES', 'fries');
    await addRelation(userId, zofia, 'STRUGGLES_WITH', 'insomnia');
    await addRelation(userId, gone, 'IS', 'private');
    aiReplies({});
    await extractStory(userId, { storyId: await addStory('Anna came by'), config });
    expect(mockContext).toContain('fries');
    expect(mockContext).not.toMatch(/insomnia|private/);
  });

  it('skips known facts and asks when only the status changed', async () => {
    const anna = await addPerson(userId, 'Anna');
    await addRelation(userId, anna, 'LIKES', 'Tea');
    aiReplies({
      people: [{ id: anna, name: 'Anna', isNew: false }],
      relations: [fact(anna), fact(anna, { status: 'past' })],
    });
    const out = await extractStory(userId, { storyId: await addStory('Anna'), config });
    expect(out).toMatchObject({ newRelations: 0, pendingReview: 1 });
    approveExtraction(userId, String(rows('SELECT id FROM pending_extractions')[0].id));
    expect(rows('SELECT status FROM relations')).toEqual([{ status: 'past' }]);
  });

  it('queues a conflict once and "replace" retires the old fact', async () => {
    const anna = await addPerson(userId, 'Anna');
    await addRelation(userId, anna, 'LIKES', 'fries');
    const potatoes = fact(anna, { relationType: 'AVOIDS', objectLabel: 'potatoes' });
    aiReplies({
      people: [{ id: anna, name: 'Anna', isNew: false }],
      relations: [potatoes],
      conflicts: [{ type: 'x', description: 'd', existingRelationId: 'r1', newRelation: potatoes }],
    });
    const out = await extractStory(userId, { storyId: await addStory('Anna'), config });
    expect(out).toMatchObject({ newRelations: 0, pendingReview: 1, conflicts: 1 });

    const id = String(rows('SELECT id FROM pending_extractions')[0].id);
    approveExtraction(userId, id, { replaceOld: true });
    approveExtraction(userId, id, { replaceOld: true }); // double tap
    expect(rows('SELECT object_label, status FROM relations ORDER BY object_label')).toEqual([
      { object_label: 'fries', status: 'past' },
      { object_label: 'potatoes', status: 'current' },
    ]);
  });

  it('a second tap on an already reviewed item changes nothing, even with new edits', async () => {
    const anna = await addPerson(userId, 'Anna');
    await addRelation(userId, anna, 'LIKES', 'Tea');
    aiReplies({
      people: [{ id: anna, name: 'Anna', isNew: false }],
      relations: [fact(anna, { status: 'past' })],
    });
    await extractStory(userId, { storyId: await addStory('Anna'), config });
    const id = String(rows('SELECT id FROM pending_extractions')[0].id);
    approveExtraction(userId, id);
    approveExtraction(userId, id, { edits: { objectLabel: 'Coffee' } });
    expect(rows('SELECT object_label FROM relations')).toEqual([{ object_label: 'Tea' }]);
    expect(rows('SELECT review_status FROM pending_extractions')).toEqual([{ review_status: 'approved' }]);
  });

  it('rolls everything back when a write fails', async () => {
    const storyId = await addStory('Zed');
    aiReplies({
      people: [{ id: 'z', name: 'Zed', isNew: true }],
      conflicts: [{ newRelation: fact('z'), existingRelationId: 'r1' }],
      relations: [fact('z', { objectLabel: 'coffee' })],
    });
    const spy = jest.spyOn(JSON, 'stringify').mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    await expect(extractStory(userId, { storyId, config })).rejects.toThrow('disk full');
    spy.mockRestore();
    expect(names()).toEqual([]);
  });
});
