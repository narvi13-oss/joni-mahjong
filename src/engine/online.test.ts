import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, playerView, applyAction, nextHand } from './game.ts';
import { decide } from './bots.ts';
import { runBots, autoPlayTimeouts, humansPending } from './online.ts';

test('árbitro: 2 personas + 2 máquinas, hasta el final', () => {
  const bots = [null, 'medio', null, 'dificil'] as const;
  let g = runBots(newGame({ seed: 5, totalHands: 4 }), [...bots], 1);
  let steps = 0;
  while (!g.finished) {
    if (g.hand.phase === 'ended') { g = runBots(nextHand(g), [...bots], steps); continue; }
    const humans = humansPending(g, [...bots]);
    assert.ok(humans.length > 0, 'si no ha terminado, espera a una persona');
    for (const s of humans) {
      if (!humansPending(g, [...bots]).includes(s)) continue;
      g = applyAction(g, s, decide(playerView(g, s), 'facil', steps++).action);
    }
    g = runBots(g, [...bots], steps);
  }
  assert.equal(g.scores.reduce((a, b) => a + b, 0), 0);
});

test('tiempo agotado: juega una máquina por la persona', () => {
  const bots = [null, 'facil', 'facil', 'facil'] as const;
  let g = runBots(newGame({ seed: 9, totalHands: 1 }), [...bots], 1);
  let n = 0;
  while (!g.finished && n++ < 2000) g = autoPlayTimeouts(g, [...bots], n);
  assert.ok(g.finished);
});
