import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractFirstCodeBlock, tokenizeCode } from './syntaxHighlight.ts';

describe('syntaxHighlight', () => {
  it('tokenizes JavaScript keywords, strings, and comments safely', () => {
    const tokens = tokenizeCode("const msg = 'hi'; // note", 'javascript');
    assert.ok(tokens.some((t) => t.kind === 'keyword' && t.value === 'const'));
    assert.ok(tokens.some((t) => t.kind === 'string' && t.value.includes('hi')));
    assert.ok(tokens.some((t) => t.kind === 'comment' && t.value.includes('note')));
  });

  it('tokenizes Python def keyword and hash comments', () => {
    const tokens = tokenizeCode('def greet(): # demo', 'python');
    assert.ok(tokens.some((t) => t.kind === 'keyword' && t.value === 'def'));
    assert.ok(tokens.some((t) => t.kind === 'comment'));
  });

  it('extracts the first fenced code block from markdown output', () => {
    const sample = 'Here is the fix:\n```html\n<h1>Hello</h1>\n```\nDone!';
    const block = extractFirstCodeBlock(sample);
    assert.deepEqual(block, { language: 'html', code: '<h1>Hello</h1>' });
  });

  it('returns null when no fenced code block exists', () => {
    assert.equal(extractFirstCodeBlock('Plain explanation text'), null);
  });
});
