import { redactQueryParams } from '../redact';

it('drops the values of a failed query, as text and as JSON', () => {
  expect(redactQueryParams('Failed query: insert into people\nparams: Ola,+48 600,note\nmore')).not.toMatch(/Ola|600|more/);
  expect(redactQueryParams('{"query":"insert","params":["Ola"]}')).not.toContain('Ola');
});

it('leaves ordinary text alone', () => {
  expect(redactQueryParams('Failed to save story')).toBe('Failed to save story');
});
