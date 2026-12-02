import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, newGame, nextHand, pendingSeats, playerView, type GameState } from './game.ts';
import { decide, type BotLevel } from './bots.ts';
import { shanten } from './shanten.ts';
import { parseTiles } from './tiles.ts';

function playGame(seed: number, levels: BotLevel[], totalHands = 4): GameState {
  let g = newGame({ seed, totalHands });
  let steps = 0;
  while (!g.finished) {
    if (g.hand.phase === 'ended') { g = nextHand(g); continue; }
    const seats = pendingSeats(g);
    assert.ok(seats.length > 0, 'alguien tiene que actuar');
    for (const s of seats) {
      if (g.hand.phase === 'ended') break;
      if (!pendingSeats(g).includes(s)) continue;
      const v = playerView(g, s);
      const { action } = decide(v, levels[s], seed * 1000 + steps);
      g = applyAction(g, s, action);
      steps++;
      assert.ok(steps < 20000, 'la partida no termina');
    }
  }
  return g;
}

test('shanten básico', () => {
  assert.equal(shanten(parseTiles('123m 456p 789s EEE R')), 0);
  assert.equal(shanten(parseTiles('123m 456p 789s EEE RR')), -1);
  assert.equal(shanten(parseTiles('19m 19p 19s ESWNRGH')), 0);
});

test('partidas completas entre máquinas: terminan y los puntos cuadran', () => {
  const levels: BotLevel[][] = [
    ['facil', 'facil', 'facil', 'facil'],
    ['medio', 'medio', 'medio', 'medio'],
    ['dificil', 'dificil', 'dificil', 'dificil'],
    ['dificil', 'facil', 'medio', 'facil'],
  ];
  let wins = 0, hands = 0;
  for (let seed = 1; seed <= 6; seed++) {
    for (const lv of levels) {
      const g = playGame(seed, lv);
      assert.equal(g.scores.reduce((a, b) => a + b, 0), 0, 'suma cero');
      for (const h of g.history) {
        hands++;
        if (h.winner !== null) {
          wins++;
          assert.ok(h.score!.points >= 8, 'ninguna mano gana con menos de 8');
        }
      }
    }
  }
  assert.ok(wins > hands * 0.2, `pocas manos ganadas: ${wins}/${hands}`);
});

test('el muro se agota en mano nula sin errores', () => {
  // Con mínimo imposible nadie gana: todas las manos acaban en nula
  let g = newGame({ seed: 3, totalHands: 1, minPoints: 1000 });
  let steps = 0;
  while (g.hand.phase !== 'ended') {
    for (const s of pendingSeats(g)) {
      if (!pendingSeats(g).includes(s)) continue;
      g = applyAction(g, s, decide(playerView(g, s), 'medio', steps++).action);
    }
  }
  assert.equal(g.hand.result!.winner, null);
  assert.equal(g.hand.wall.length, 0);
});
