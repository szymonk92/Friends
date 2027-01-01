import { attributeChipsFrom, diffBrainDump, relationsToRetire } from '../brain-dump-diff';
import type { BrainDumpAttribute, BrainDumpResult } from '../brain-dump';

const attr = (relationType: BrainDumpAttribute['relationType'], objectLabel: string): BrainDumpAttribute => ({
  relationType, objectLabel, confidence: 0.9, assertion: 'asserted',
});
const chipsFor = (attributes: BrainDumpAttribute[], existing: { id: string; relationType: string; objectLabel: string }[]) => {
  const result: BrainDumpResult = { socialHandles: [], languages: [], mentionedOthers: [], attributes };
  return attributeChipsFrom(result, diffBrainDump(result, { attributes: existing }));
};
const accept = (chips: ReturnType<typeof chipsFor>, label: string) =>
  chips.map((c) => ({ ...c, accepted: c.value.objectLabel === label }));

describe('brain-dump attribute chips', () => {
  it('retires the fact the accepted chip replaces, not a neighbour, when a known fact is hidden', () => {
    const chips = chipsFor(
      [attr('CAN', 'speaks French'), attr('CAN', 'studied biology'), attr('CAN', 'programmer in Java')],
      [
        { id: 'french', relationType: 'CAN', objectLabel: 'speaks French' },
        { id: 'study', relationType: 'CAN', objectLabel: 'studied chemistry' },
        { id: 'prog', relationType: 'CAN', objectLabel: 'programmer in PHP' },
      ]
    );
    expect(chips.map((c) => c.value.objectLabel)).toEqual(['studied biology', 'programmer in Java']);
    expect(relationsToRetire(accept(chips, 'programmer in Java'))).toEqual(['prog']);
  });

  it('retires the opposite fact on an accepted conflict, and nothing when nothing is accepted', () => {
    const chips = chipsFor([attr('DISLIKES', 'pasta')], [{ id: 'old', relationType: 'LIKES', objectLabel: 'pasta' }]);
    expect(chips[0]).toMatchObject({ diff: 'CONFLICT', accepted: false, replacesLabel: 'pasta' });
    expect(relationsToRetire(chips)).toEqual([]);
    expect(relationsToRetire(accept(chips, 'pasta'))).toEqual(['old']);
  });
});
