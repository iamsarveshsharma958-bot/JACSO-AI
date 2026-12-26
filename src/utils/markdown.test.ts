import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeUrl, parseInlineTokens, parseMarkdownBlocks } from './markdown';

test('parseMarkdownBlocks parses headings, paragraphs, lists, quotes, and closed/open code blocks', () => {
  const md = [
    '# JACSO AI Guide',
    '',
    'Here is a **bold** point with `inline()`.',
    '',
    '- First item',
    '- Second item',
    '',
    '```ts',
    'const x = 42;',
    '```',
    '',
    '> Helpful note',
  ].join('\n');

  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'list');
  assert.equal(blocks[3].type, 'code');
  if (blocks[3].type === 'code') {
    assert.equal(blocks[3].language, 'ts');
    assert.equal(blocks[3].code, 'const x = 42;');
  }
  assert.equal(blocks[4].type, 'blockquote');
});

test('parseMarkdownBlocks handles unclosed streaming code fences gracefully', () => {
  const streaming = '```python\nprint("namaste")';
  const blocks = parseMarkdownBlocks(streaming);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, 'code');
  if (blocks[0].type === 'code') {
    assert.equal(blocks[0].language, 'python');
    assert.equal(blocks[0].code, 'print("namaste")');
  }
});

test('parseInlineTokens handles bold, italic, code, and safe vs unsafe links', () => {
  const tokens = parseInlineTokens(
    'Try **bold**, *italic*, `code`, [docs](https://example.com), and [bad](javascript:alert(1)).'
  );
  assert.ok(tokens.some((t) => t.type === 'bold' && t.value === 'bold'));
  assert.ok(tokens.some((t) => t.type === 'italic' && t.value === 'italic'));
  assert.ok(tokens.some((t) => t.type === 'code' && t.value === 'code'));
  assert.ok(tokens.some((t) => t.type === 'link' && t.href === 'https://example.com'));
  assert.ok(!tokens.some((t) => t.type === 'link' && t.href.startsWith('javascript:')));
  assert.equal(isSafeUrl('https://google.com'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
});

test('parseMarkdownBlocks parses GFM tables cleanly', () => {
  const md = ['| Tool | Speed |', '| --- | --- |', '| JACSO Swift | Fast |', '| JACSO Pro | Deep |'].join(
    '\n'
  );
  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, 'table');
  if (blocks[0].type === 'table') {
    assert.deepEqual(blocks[0].headers, ['Tool', 'Speed']);
    assert.equal(blocks[0].rows.length, 2);
    assert.deepEqual(blocks[0].rows[0], ['JACSO Swift', 'Fast']);
  }
});

