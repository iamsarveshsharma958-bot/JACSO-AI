import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMemoryItem,
  buildActiveMemoryContext,
  deleteMemoryItem,
  parseCreativeHistory,
  parseStoredSettings,
  toggleMemoryItem,
} from './settingsStore.ts';

describe('settingsStore', () => {
  it('clamps voice rate and falls back safely on invalid settings JSON', () => {
    const fallback = parseStoredSettings('{not valid');
    assert.equal(fallback.theme, 'dark');
    assert.equal(fallback.voiceRate, 1);

    const clamped = parseStoredSettings(JSON.stringify({ theme: 'light', voiceRate: 9.9 }));
    assert.equal(clamped.theme, 'light');
    assert.equal(clamped.voiceRate, 1.6);
  });

  it('manages memory CRUD and respects global memory toggle', () => {
    let items = addMemoryItem([], 'Prefer short TypeScript examples', 'preference', 100);
    items = addMemoryItem(items, 'Preparing for Android interview', 'goal', 200);
    assert.equal(items.length, 2);

    assert.equal(buildActiveMemoryContext(items, false).length, 0);
    assert.equal(buildActiveMemoryContext(items, true).length, 2);

    items = toggleMemoryItem(items, items[0].id);
    assert.equal(buildActiveMemoryContext(items, true).length, 1);

    items = deleteMemoryItem(items, items[0].id);
    assert.equal(items.length, 1);
  });

  it('filters out non-data-image URLs from creative history', () => {
    const parsed = parseCreativeHistory(
      JSON.stringify([
        {
          id: 'good',
          prompt: 'Logo',
          imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
          createdAt: 1,
        },
        {
          id: 'bad',
          prompt: 'Evil',
          imageUrl: 'javascript:alert(1)',
          createdAt: 2,
        },
      ])
    );
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].id, 'good');
  });
});
