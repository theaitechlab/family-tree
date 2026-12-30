/* run: node tests/alerts.test.mjs */
import assert from 'node:assert/strict';
let dot = false;
const store = new Map();
globalThis.location = { search: '?t=1' };
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
globalThis.document = { getElementById: () => ({ classList: { toggle: (c, on) => { dot = on; } } }) };
const { setMessages, readMessages, setChanges, hasAlert } = await import('../js/alerts.js');
setMessages([{ id: 'a' }]); assert.ok(dot && hasAlert('inbox'));
readMessages([{ id: 'a' }]); assert.ok(!dot);
setMessages([{ id: 'a' }]); assert.ok(!dot);
setMessages([{ id: 'a' }, { id: 'b' }]); assert.ok(dot);
readMessages([]); setChanges([{}]); assert.ok(dot && hasAlert('review'));
setChanges([]); assert.ok(!dot);
console.log('Alert checks passed.');
