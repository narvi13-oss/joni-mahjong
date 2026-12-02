import { applyAction, nextHand, pendingSeats, playerView, type GameState } from './game.ts';
import { decide, type BotLevel } from './bots.ts';
import { humansPending, runBots } from './online.ts';

/**
 * Relojes del modo Online.
 * - Tu turno: cuenta atrás de 30 s. Si llega a 0, empieza a gastarse tu banco de tiempo (45 s).
 * - Si se acaba también el banco: AVISO, una máquina hace esa jugada por ti y el banco vuelve a 45 s.
 * - 2.º aviso: "en el siguiente aviso quedarás descalificado".
 * - 3.er aviso: descalificado; una máquina juega por ti el resto de la partida.
 * - Para reclamar un descarte (pung, chow…) hay 15 s; si no contestas, se pasa (sin aviso).
 * - Al terminar una mano, la siguiente empieza sola a los 45 s.
 */

export const CLOCK = { turn: 30, bank: 45, claim: 15, handEnd: 45, maxWarnings: 3 } as const;

export interface Clock {
  bank: number[];
  warnings: number[];
  dq: boolean[];
  kind: 'turn' | 'claims' | 'handEnd' | null;
  turnSeat: number | null;
  /** Milisegundos (epoch) en que empezó el turno o la espera actual. */
  startedAt: number | null;
  deadline: number | null;
}

export function newClock(): Clock {
  return {
    bank: [CLOCK.bank, CLOCK.bank, CLOCK.bank, CLOCK.bank],
    warnings: [0, 0, 0, 0],
    dq: [false, false, false, false],
    kind: null, turnSeat: null, startedAt: null, deadline: null,
  };
}

/** Las máquinas efectivas: las de la sala más los humanos descalificados. */
export function effectiveBots(bots: (BotLevel | null)[], clock: Clock): (BotLevel | null)[] {
  return bots.map((b, i) => b ?? (clock.dq[i] ? 'medio' : null));
}

/** Programa el siguiente reloj según el estado de la partida. */
export function schedule(clock: Clock, g: GameState, bots: (BotLevel | null)[], now: number, turnSeconds: number = CLOCK.turn): Clock {
  const c: Clock = { ...clock, bank: [...clock.bank], warnings: [...clock.warnings], dq: [...clock.dq] };
  const eff = effectiveBots(bots, c);
  c.kind = null; c.turnSeat = null; c.startedAt = null; c.deadline = null;
  if (g.finished) return c;
  if (g.hand.phase === 'ended') {
    c.kind = 'handEnd'; c.startedAt = now; c.deadline = now + CLOCK.handEnd * 1000;
    return c;
  }
  const humans = humansPending(g, eff);
  if (!humans.length) return c;
  if (g.hand.phase === 'discard') {
    const seat = g.hand.turn;
    c.kind = 'turn'; c.turnSeat = seat; c.startedAt = now;
    c.deadline = now + (turnSeconds + c.bank[seat]) * 1000;
  } else {
    c.kind = 'claims'; c.startedAt = now; c.deadline = now + CLOCK.claim * 1000;
  }
  return c;
}

/** Una persona ha jugado: si se pasó de los 30 s, se descuenta de su banco. */
export function chargeAction(clock: Clock, seat: number, now: number, turnSeconds: number = CLOCK.turn): Clock {
  if (clock.kind !== 'turn' || clock.turnSeat !== seat || clock.startedAt === null) return clock;
  const used = (now - clock.startedAt) / 1000 - turnSeconds;
  if (used <= 0) return clock;
  const bank = [...clock.bank];
  bank[seat] = Math.max(0, Math.round((bank[seat] - used) * 10) / 10);
  return { ...clock, bank };
}

export interface TimeoutResult { g: GameState; clock: Clock; warnedSeat: number | null }

/** Se acabó el tiempo: aviso + jugada automática, pasar en reclamos o repartir la siguiente mano. */
export function applyTimeout(
  g0: GameState, clock0: Clock, bots: (BotLevel | null)[], now: number, turnSeconds: number = CLOCK.turn, seed = now,
): TimeoutResult | null {
  if (!clock0.deadline || now < clock0.deadline) return null;
  let g = g0;
  const clock: Clock = { ...clock0, bank: [...clock0.bank], warnings: [...clock0.warnings], dq: [...clock0.dq] };
  let warnedSeat: number | null = null;

  if (clock.kind === 'handEnd') {
    if (g.finished || g.hand.phase !== 'ended') return null;
    g = nextHand(g);
  } else if (clock.kind === 'turn' && clock.turnSeat !== null) {
    const seat = clock.turnSeat;
    if (g.hand.phase !== 'discard' || g.hand.turn !== seat) return null;
    warnedSeat = seat;
    clock.warnings[seat]++;
    clock.bank[seat] = CLOCK.bank;
    if (clock.warnings[seat] >= CLOCK.maxWarnings) clock.dq[seat] = true;
    g = applyAction(g, seat, decide(playerView(g, seat), 'medio', seed).action);
  } else if (clock.kind === 'claims') {
    const eff = effectiveBots(bots, clock);
    for (const s of pendingSeats(g)) {
      if (eff[s] || g.hand.phase === 'ended' || !pendingSeats(g).includes(s)) continue;
      g = applyAction(g, s, { type: 'pass' });
    }
  } else {
    return null;
  }
  g = runBots(g, effectiveBots(bots, clock), seed);
  return { g, clock: schedule(clock, g, bots, now, turnSeconds), warnedSeat };
}
