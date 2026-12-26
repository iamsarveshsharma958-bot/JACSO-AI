import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendMessageToConversation,
  createConversation,
  deleteConversationById,
  deriveConversationTitle,
  filterConversations,
  getDateBucket,
  parseStoredConversations,
  prepareEditMessage,
  prepareRegenerate,
  renameConversation,
  togglePinConversation,
  updateMessageInConversation,
} from './chatStore';

test('deriveConversationTitle trims whitespace and truncates cleanly', () => {
  assert.equal(deriveConversationTitle('   Hello   world  '), 'Hello world');
  assert.equal(deriveConversationTitle('   ', 'Fallback'), 'Fallback');
  const longText = 'A'.repeat(60);
  const derived = deriveConversationTitle(longText);
  assert.equal(derived.length, 44);
  assert.ok(derived.endsWith('…'));
});

test('appendMessageToConversation sets title on first user message and sorts by updatedAt', () => {
  const c1 = createConversation('New chat', 100);
  const c2 = createConversation('Earlier chat', 200);
  let list = [c1, c2];

  list = appendMessageToConversation(
    list,
    c1.id,
    { id: 'm1', role: 'user', content: 'हिन्दी में कविता लिखें', createdAt: 300 },
    300
  );

  assert.equal(list[0].id, c1.id);
  assert.equal(list[0].title, 'हिन्दी में कविता लिखें');
  assert.equal(list[0].messages.length, 1);
});

test('updateMessageInConversation updates target message content and clears error', () => {
  const c1 = createConversation('Chat', 100);
  let list = appendMessageToConversation(
    [c1],
    c1.id,
    { id: 'a1', role: 'assistant', content: '', createdAt: 101, error: 'Network error' },
    101
  );

  list = updateMessageInConversation(list, c1.id, 'a1', {
    content: 'Streamed reply',
    error: undefined,
  });

  assert.equal(list[0].messages[0].content, 'Streamed reply');
  assert.equal(list[0].messages[0].error, undefined);
});

test('prepareRegenerate resets target assistant message and keeps history up to preceding user message', () => {
  const c1 = {
    id: 'conv_1',
    title: 'Test',
    createdAt: 1,
    updatedAt: 4,
    messages: [
      { id: 'u1', role: 'user' as const, content: 'First prompt', createdAt: 1 },
      { id: 'a1', role: 'assistant' as const, content: 'First answer', createdAt: 2 },
      { id: 'u2', role: 'user' as const, content: 'Second prompt', createdAt: 3 },
      { id: 'a2', role: 'assistant' as const, content: 'Second answer', createdAt: 4 },
    ],
  };

  const prep = prepareRegenerate([c1], 'conv_1', 'a1', 10);
  assert.ok(prep);
  assert.equal(prep.targetAssistantId, 'a1');
  assert.deepEqual(prep.historyForApi, [{ role: 'user', content: 'First prompt' }]);
  assert.equal(prep.updatedConversations[0].messages.length, 2);
  assert.equal(prep.updatedConversations[0].messages[1].content, '');
});

test('deleteConversationById removes conversation and picks next active id', () => {
  const c1 = createConversation('One', 100);
  const c2 = createConversation('Two', 200);
  const res = deleteConversationById([c2, c1], c2.id, c2.id);
  assert.equal(res.conversations.length, 1);
  assert.equal(res.nextActiveId, c1.id);

  const emptyRes = deleteConversationById([c1], c1.id, c1.id);
  assert.equal(emptyRes.conversations.length, 0);
  assert.equal(emptyRes.nextActiveId, null);
});

test('parseStoredConversations handles invalid JSON safely', () => {
  assert.deepEqual(parseStoredConversations('not-json'), []);
  assert.deepEqual(parseStoredConversations('{"invalid":true}'), []);
  const serialized = JSON.stringify([createConversation('Saved', 500)]);
  const parsed = parseStoredConversations(serialized);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Saved');
});

test('getDateBucket categorizes timestamps accurately', () => {
  const noonToday = new Date(2026, 5, 15, 12, 0, 0).getTime();
  const morningToday = new Date(2026, 5, 15, 8, 0, 0).getTime();
  const yesterday = new Date(2026, 5, 14, 15, 0, 0).getTime();
  const threeDaysAgo = new Date(2026, 5, 12, 10, 0, 0).getTime();
  const monthAgo = new Date(2026, 4, 10, 10, 0, 0).getTime();

  assert.equal(getDateBucket(morningToday, noonToday), 'today');
  assert.equal(getDateBucket(yesterday, noonToday), 'yesterday');
  assert.equal(getDateBucket(threeDaysAgo, noonToday), 'week');
  assert.equal(getDateBucket(monthAgo, noonToday), 'earlier');
});

test('renameConversation, togglePinConversation, filterConversations, and prepareEditMessage work cleanly', () => {
  const c1 = createConversation('Alpha chat', 100);
  const c2 = createConversation('Beta notes', 200);
  let list = [c2, c1];

  list = renameConversation(list, c1.id, '  Renamed Alpha  ', 150);
  assert.equal(list.find((c) => c.id === c1.id)?.title, 'Renamed Alpha');

  list = togglePinConversation(list, c1.id);
  assert.equal(list[0].id, c1.id);
  assert.equal(list[0].pinned, true);

  assert.equal(filterConversations(list, 'beta').length, 1);

  const withTurn = appendMessageToConversation(
    list,
    c1.id,
    { id: 'u1', role: 'user', content: 'Old question', createdAt: 160 },
    160
  );
  const edited = prepareEditMessage(withTurn, c1.id, 'u1', 'New question', 300);
  assert.ok(edited);
  assert.deepEqual(edited.historyForApi, [{ role: 'user', content: 'New question' }]);
  assert.equal(edited.updatedConversations[0].title, 'New question');
  assert.equal(edited.updatedConversations[0].messages.length, 2);
});

