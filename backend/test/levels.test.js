import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levelOf } from '../src/levels.js';

test('pontos viram níveis', () => {
  assert.equal(levelOf(0).name, 'Novato');
  assert.equal(levelOf(149).name, 'Novato');
  assert.equal(levelOf(150).name, 'Constante');
  assert.equal(levelOf(600).name, 'Imparável');
  assert.deepEqual(levelOf(5000), { name: 'Lenda', index: 3, nextAt: null, nextName: null });
  assert.equal(levelOf(150).nextAt, 600);
});
