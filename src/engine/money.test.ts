import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleMoney } from './money.ts';

test('reparto por puntos: ejemplo del documento (10 €, 0,10 €/punto)', () => {
  assert.deepEqual(settleMoney([120, 30, -50, -100], 10, 'points'), [12, 3, -5, -10]);
});

test('nadie pierde más de lo que puso; los ganadores cobran en proporción', () => {
  const r = settleMoney([200, 0, -50, -150], 10, 'points');
  assert.equal(r[3], -10);
  assert.equal(r[2], -5);
  assert.equal(r[0], 15);
  assert.equal(r.reduce((a, b) => a + b, 0), 0);
});

test('bote al ganador, con empate', () => {
  assert.deepEqual(settleMoney([50, -10, -20, -20], 20, 'pot'), [60, -20, -20, -20]);
  assert.deepEqual(settleMoney([30, 30, -30, -30], 10, 'pot'), [10, 10, -10, -10]);
});

test('sin apuesta no se mueve dinero', () => {
  assert.deepEqual(settleMoney([10, -10, 0, 0], 0, 'points'), [0, 0, 0, 0]);
});
