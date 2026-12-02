// node --test office/handoff-watch.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGENTS, isEvent } from './events.mjs';
import { ownerOf } from './handoff-watch.mjs';

const st = (account) => ({ id: 'TASK-1', agents: { coder: { account } } });

test('ownerOf: lấy tài khoản coder khi hợp lệ', () => {
  assert.equal(ownerOf(st('agy3'), 'agy2'), 'agy3');
  assert.equal(ownerOf(st('agy2'), 'agy1'), 'agy2');
});
test('ownerOf: thiếu/không hợp lệ thì dùng fallback', () => {
  assert.equal(ownerOf({ id: 'T' }, 'agy2'), 'agy2');
  assert.equal(ownerOf(st('agy9'), 'agy2'), 'agy2');
  assert.equal(ownerOf(st(null), 'agy1'), 'agy1');
});
test('ownerOf: máy thợ chỉ nhận agy2/agy3, bỏ agy1', () => {
  assert.equal(ownerOf(st('agy1'), 'agy2', ['agy2', 'agy3']), 'agy2');
  assert.equal(ownerOf(st('agy3'), 'agy2', ['agy2', 'agy3']), 'agy3');
});
test('agy3 là vai hợp lệ', () => {
  assert.ok(AGENTS.includes('agy3'));
  assert.ok(isEvent({ who: 'agy3', type: 'work' }));
});
