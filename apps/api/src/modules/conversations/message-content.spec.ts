import {
  DELETED_MESSAGE_PLACEHOLDER,
  MESSAGE_MAX_LENGTH,
  normaliseMessageContent,
  visibleContent,
} from './message-content';

describe('normaliseMessageContent', () => {
  it('accepts an ordinary message', () => {
    expect(normaliseMessageContent('See you at Gate 2!')).toEqual({
      ok: true,
      value: 'See you at Gate 2!',
    });
  });

  it('trims surrounding whitespace', () => {
    expect(normaliseMessageContent('   hello   ').value).toBe('hello');
  });

  it('rejects an empty message', () => {
    const result = normaliseMessageContent('');
    expect(result.ok).toBe(false);
    expect(result.error).toBe('Message cannot be empty.');
  });

  it('rejects whitespace-only messages (trimmed before the emptiness check)', () => {
    for (const input of ['   ', '\n\n', '\t', ' \n \t ']) {
      expect(normaliseMessageContent(input).ok).toBe(false);
    }
  });

  it('accepts a message at exactly the limit', () => {
    expect(normaliseMessageContent('x'.repeat(MESSAGE_MAX_LENGTH)).ok).toBe(true);
  });

  it('rejects a message over the limit', () => {
    const result = normaliseMessageContent('x'.repeat(MESSAGE_MAX_LENGTH + 1));
    expect(result.ok).toBe(false);
    expect(result.error).toContain('4000');
  });

  it('counts length after trimming, so padding cannot push a valid message over', () => {
    expect(normaliseMessageContent(`  ${'x'.repeat(MESSAGE_MAX_LENGTH)}  `).ok).toBe(true);
  });

  it('rejects non-text input', () => {
    for (const input of [null, undefined, 42, {}, []]) {
      expect(normaliseMessageContent(input).ok).toBe(false);
    }
  });
});

describe('visibleContent', () => {
  it('returns the message when it has not been deleted', () => {
    expect(visibleContent('hello', null)).toBe('hello');
  });

  it('never leaks the original text of a deleted message', () => {
    expect(visibleContent('something private', 1_700_000_000_000)).toBe(
      DELETED_MESSAGE_PLACEHOLDER,
    );
  });
});
