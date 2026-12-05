import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeDrill, decodeDrill } from '../public/drills/js/share.js';
import { validateDrill } from '../public/drills/js/storage.js';
import { explainText } from '../public/drills/js/explain.js';

const drill = {
  v: 1, id: 'd1', name: 'פיק אנד רול', created: 0, updated: 0,
  players: [
    { id: 'p1', team: 'O', num: 1, x: 750, y: 950, raw: [[[0, 0], [10, 10]]] },
    { id: 'p5', team: 'O', num: 5, x: 900, y: 600, raw: [] },
  ],
  phases: [{ actions: [
    { id: 'a', type: 'screen', from: 'p5', to: 'p1', pts: Array.from({ length: 80 }, (_, i) => [900 - i, 600 + i * 4]), raw: [] },
    { id: 'b', type: 'pass', from: 'p1', to: 'p5', pts: [[750, 950], [900, 600]], raw: [] },
  ] }],
};

test('קישור שיתוף: הלוך וחזור', async () => {
  const hash = await encodeDrill(drill);
  assert.match(hash, /^d=[A-Za-z0-9_-]+$/);
  assert.ok(hash.length < 600, `ארוך מדי: ${hash.length}`);
  const back = await decodeDrill('#' + hash);
  assert.equal(validateDrill(back), true);
  assert.equal(back.name, 'פיק אנד רול');
  assert.equal(explainText(back), explainText(drill));
});

test('קישור פגום מחזיר null', async () => {
  assert.equal(await decodeDrill('#d=zzzz'), null);
  assert.equal(await decodeDrill('#other'), null);
});
