import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from './game.ts';
import { runBots } from './online.ts';
import { CLOCK, applyTimeout, chargeAction, newClock, schedule } from './clock.ts';

const bots = [null, 'facil', 'facil', 'facil'] as const;

test('el turno dura 30 s + banco; pasarse descuenta del banco', () => {
  const g = runBots(newGame({ seed: 2, totalHands: 1 }), [...bots], 1);
  const c = schedule(newClock(), g, [...bots], 0);
  assert.equal(c.kind, 'turn');
  assert.equal(c.deadline, (CLOCK.turn + CLOCK.bank) * 1000);
  const charged = chargeAction(c, 0, 40_000); // 40 s: 10 s del banco
  assert.equal(charged.bank[0], 35);
  assert.equal(chargeAction(c, 0, 20_000).bank[0], 45, 'en 20 s no se gasta banco');
});

test('tres avisos: descalificado y la partida sigue con una máquina', () => {
  let g = runBots(newGame({ seed: 4, totalHands: 1 }), [...bots], 1);
  let now = 0;
  let c = schedule(newClock(), g, [...bots], now);
  const warnings: number[] = [];
  let guard = 0;
  while (!g.finished && guard++ < 500) {
    now = (c.deadline ?? now) + 1;
    const r = applyTimeout(g, c, [...bots], now);
    if (!r) break;
    g = r.g; c = r.clock;
    if (r.warnedSeat !== null) warnings.push(c.warnings[0]);
  }
  assert.ok(g.finished, 'la partida termina');
  assert.deepEqual(warnings.slice(0, 3), [1, 2, 3]);
  assert.ok(c.dq[0], 'descalificado al tercer aviso');
  assert.equal(warnings.length, 3, 'tras descalificar, no hay más avisos');
});
