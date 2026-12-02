import { applyAction, nextHand, pendingSeats, playerView, type GameState } from './game.ts';
import { decide, type BotLevel } from './bots.ts';

/**
 * Lógica pura del árbitro online (sin base de datos), para poder probarla.
 * `bots[s]` es el nivel de la máquina del asiento s, o null si es una persona.
 */

/** Hace jugar a las máquinas hasta que le toque a una persona (o termine la mano). */
export function runBots(state: GameState, bots: (BotLevel | null)[], seed = Date.now()): GameState {
  let g = state;
  let guard = 0;
  for (;;) {
    if (g.hand.phase === 'ended') return g;
    const pending = pendingSeats(g);
    const botSeats = pending.filter((s) => bots[s]);
    if (botSeats.length === 0) return g;
    for (const s of botSeats) {
      if (g.hand.phase === 'ended' || !pendingSeats(g).includes(s)) continue;
      g = applyAction(g, s, decide(playerView(g, s), bots[s]!, seed + guard).action);
    }
    if (++guard > 5000) throw new Error('Bucle de máquinas sin fin');
  }
}

/**
 * Se acabó el tiempo de los humanos que debían actuar: una máquina (nivel medio)
 * juega por ellos. Si la mano había terminado, se reparte la siguiente.
 */
export function autoPlayTimeouts(state: GameState, bots: (BotLevel | null)[], seed = Date.now()): GameState {
  let g = state;
  if (g.hand.phase === 'ended') return g.finished ? g : runBots(nextHand(g), bots, seed);
  for (const s of pendingSeats(g)) {
    if (bots[s] || g.hand.phase === 'ended' || !pendingSeats(g).includes(s)) continue;
    g = applyAction(g, s, decide(playerView(g, s), 'medio', seed + s).action);
  }
  return runBots(g, bots, seed);
}

/** ¿Hay alguna persona que tenga que actuar? */
export function humansPending(state: GameState, bots: (BotLevel | null)[]): number[] {
  if (state.hand.phase === 'ended') return [];
  return pendingSeats(state).filter((s) => !bots[s]);
}
