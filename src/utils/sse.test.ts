import test from 'node:test';
import assert from 'node:assert/strict';
import { consumeSseBuffer } from './sse';

test('consumeSseBuffer handles split chunks across frames cleanly', () => {
  const part1 = 'data: {"type":"chunk","text":"Hello "}\n\ndata: {"type":"ch';
  const r1 = consumeSseBuffer('', part1);
  assert.equal(r1.events.length, 1);
  assert.deepEqual(r1.events[0], { type: 'chunk', text: 'Hello ' });

  const part2 = 'unk","text":"JACSO"}\n\ndata: {"type":"done"}\n\n';
  const r2 = consumeSseBuffer(r1.remainingBuffer, part2);
  assert.equal(r2.events.length, 2);
  assert.deepEqual(r2.events[0], { type: 'chunk', text: 'JACSO' });
  assert.deepEqual(r2.events[1], { type: 'done' });
  assert.equal(r2.remainingBuffer, '');
});

test('consumeSseBuffer parses error frames', () => {
  const payload = 'data: {"type":"error","code":"RATE_LIMIT","message":"Too fast"}\n\n';
  const res = consumeSseBuffer('', payload);
  assert.equal(res.events.length, 1);
  assert.deepEqual(res.events[0], {
    type: 'error',
    code: 'RATE_LIMIT',
    message: 'Too fast',
  });
});
