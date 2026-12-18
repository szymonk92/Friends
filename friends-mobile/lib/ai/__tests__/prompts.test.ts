import { describe, expect, it } from '@jest/globals';
import { LANGUAGE_RULES, createExtractionPrompt, createSystemPrompt } from '../prompts';

describe('prompts carry the language rules', () => {
  it('system prompt', () => expect(createSystemPrompt()).toContain(LANGUAGE_RULES));
  it('rules keep names and enums apart', () => {
    expect(LANGUAGE_RULES).toMatch(/SAME language as the story/);
    expect(LANGUAGE_RULES).toMatch(/enum value stay in English/);
  });
  it('extraction prompt', () => {
    const p = createExtractionPrompt({ storyText: '田中さんと会った', existingPeople: [], taggedPeople: [] } as never);
    expect(p).toContain(LANGUAGE_RULES);
  });
});
