import { describe, it, expect } from '@jest/globals';
import { findConnectionProblem } from '../validate';

const link = (a: string, b: string, t = 'friend') => ({ person1Id: a, person2Id: b, relationshipType: t });

describe('findConnectionProblem', () => {
  it('rejects a link from a person to themselves', () => {
    expect(findConnectionProblem(link('a', 'a'), [])).toBe('self');
  });

  it('accepts a new pair', () => {
    expect(findConnectionProblem(link('a', 'b'), [link('a', 'c')])).toBeNull();
  });

  it('rejects the same pair and type in the same direction', () => {
    expect(findConnectionProblem(link('a', 'b'), [link('a', 'b')])).toBe('duplicate');
  });

  it('rejects the same pair and type in the opposite direction', () => {
    expect(findConnectionProblem(link('a', 'b'), [link('b', 'a')])).toBe('duplicate');
  });

  it('allows a different type between the same pair', () => {
    expect(findConnectionProblem(link('a', 'b', 'colleague'), [link('a', 'b', 'friend')])).toBeNull();
  });
});
