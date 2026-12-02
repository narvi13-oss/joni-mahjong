import {
  NUM_PLAYING_TYPES, isDragon, isHonor, isSuited, isWind, suitOf, type Tile,
} from './tiles.ts';
import { meldTiles, waitingTiles } from './win.ts';
import { scoreHand } from './scoring.ts';
import { shanten, usefulTiles } from './shanten.ts';
import { seatWind, type Action, type ClaimAction, type PlayerView } from './game.ts';
import { createRng } from './wall.ts';

/**
 * Máquinas. Solo usan la vista del jugador (su mano y lo que está a la vista):
 * nunca ven las fichas de los demás ni el muro.
 */

export type BotLevel = 'facil' | 'medio' | 'dificil';

export interface Advice {
  action: Action;
  /** Explicación en español para el tutor. */
  reason: string;
}

/** Copias de cada ficha que el jugador no ve (pueden estar en el muro o en otras manos). */
export function unseenCounts(v: PlayerView): number[] {
  const u = new Array<number>(NUM_PLAYING_TYPES).fill(4);
  const see = (t: Tile) => { if (t < NUM_PLAYING_TYPES) u[t] = Math.max(0, u[t] - 1); };
  v.hand.myHand.forEach(see);
  v.hand.discards.flat().forEach(see);
  for (const ms of v.hand.melds) for (const m of ms) meldTiles(m).forEach(see);
  return u;
}

interface Plan { suit: number | null; strength: number }

/** Plan de valor para llegar a 8 puntos: sobre todo, ir a un palo (+ honores). */
function valuePlan(v: PlayerView): Plan {
  const tiles = [...v.hand.myHand, ...v.hand.melds[v.seat].flatMap(meldTiles)];
  const bySuit = [0, 1, 2].map((s) => tiles.filter((t) => suitOf(t) === s).length);
  const honors = tiles.filter(isHonor).length;
  const best = bySuit.indexOf(Math.max(...bySuit));
  const meldsOk = v.hand.melds[v.seat].every((m) => isHonor(m.tile) || suitOf(m.tile) === best);
  const strength = bySuit[best] + honors;
  return { suit: meldsOk && strength >= 9 ? best : null, strength };
}

function isValueHonor(v: PlayerView, t: Tile): boolean {
  return isDragon(t) || t === seatWind(v.hand, v.seat) || t === v.hand.prevalentWind;
}

/** Mejor puntuación posible si la mano de 13 queda en espera (0 si ninguna espera vale). */
function bestWaitValue(v: PlayerView, hand13: Tile[]): { valid: number; best: number } {
  const melds = v.hand.melds[v.seat];
  const waits = waitingTiles(hand13, melds);
  let valid = 0, best = 0;
  for (const w of waits) {
    const r = scoreHand({
      concealed: [...hand13, w], melds, winningTile: w, selfDrawn: false,
      seatWind: seatWind(v.hand, v.seat), prevalentWind: v.hand.prevalentWind,
      twoConcealedKongsPoints: v.options.twoConcealedKongsPoints,
    });
    if (r && r.points >= v.options.minPoints) { valid++; best = Math.max(best, r.points); }
  }
  return { valid, best };
}

interface DiscardEval { tile: Tile; shanten: number; useful: number; score: number; validWaits: number }

function evaluateDiscards(v: PlayerView, level: BotLevel): DiscardEval[] {
  const hand = v.hand.myHand;
  const meldCount = v.hand.melds[v.seat].length;
  const unseen = level === 'facil' ? new Array<number>(NUM_PLAYING_TYPES).fill(4) : unseenCounts(v);
  const plan = level === 'facil' ? { suit: null, strength: 0 } : valuePlan(v);
  const out: DiscardEval[] = [];
  for (const t of new Set(hand)) {
    const rest = [...hand];
    rest.splice(rest.indexOf(t), 1);
    const s = shanten(rest, meldCount);
    const useful = usefulTiles(rest, meldCount, unseen).count;
    let score = -s * 1000 + useful * 10;
    let validWaits = 0;
    if (level !== 'facil') {
      if (plan.suit !== null && isSuited(t) && suitOf(t) !== plan.suit) score += 40;
      if (isHonor(t)) {
        const copies = hand.filter((x) => x === t).length;
        if (copies === 1 && !isValueHonor(v, t)) score += 15;
        if (copies >= 2 && isValueHonor(v, t)) score -= 60;
      }
      if (s === 0) {
        const w = bestWaitValue(v, rest);
        validWaits = w.valid;
        // En espera sin ninguna ficha que llegue a 8 puntos no se puede ganar
        score += w.valid > 0 ? 200 + w.best : -700;
      }
    }
    out.push({ tile: t, shanten: s, useful, score, validWaits });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Defensa (difícil): si alguien parece cerca de ganar, preferir fichas seguras. */
function dangerOf(v: PlayerView, t: Tile): number {
  let danger = 0;
  for (let p = 0; p < 4; p++) {
    if (p === v.seat) continue;
    const exposed = v.hand.melds[p].filter((m) => !m.concealed).length;
    const threat = exposed >= 3 || (exposed >= 2 && v.hand.wallCount < 40) || v.hand.wallCount < 20;
    if (!threat) continue;
    if (v.hand.discards[p].includes(t)) continue; // ya lo tiró él: seguro contra él
    const seen = 4 - unseenCounts(v)[t];
    danger += isHonor(t) ? (seen >= 3 ? 0 : 1) : 2;
  }
  return danger;
}

function pickDiscard(v: PlayerView, level: BotLevel, rng: () => number): DiscardEval {
  const evals = evaluateDiscards(v, level);
  if (level === 'facil') {
    if (rng() < 0.25) return evals[Math.floor(rng() * evals.length)];
    const top = evals.filter((e) => e.shanten === evals[0].shanten);
    return top[Math.floor(rng() * Math.min(3, top.length))];
  }
  if (level === 'dificil') {
    const myShanten = evals[0].shanten;
    if (myShanten >= 2) {
      const scored = evals.map((e) => ({ e, s: e.score - dangerOf(v, e.tile) * 400 }));
      scored.sort((a, b) => b.s - a.s);
      return scored[0].e;
    }
  }
  return evals[0];
}

function claimGain(v: PlayerView, a: ClaimAction): number {
  const offered = v.hand.offered!.tile;
  const hand = [...v.hand.myHand];
  const meldCount = v.hand.melds[v.seat].length;
  const before = shanten(hand, meldCount);
  let rest: Tile[];
  if (a.type === 'pung') { rest = [...hand]; rest.splice(rest.indexOf(offered), 1); rest.splice(rest.indexOf(offered), 1); }
  else if (a.type === 'kong') return isHonor(offered) ? 1 : 0;
  else if (a.type === 'chow') {
    rest = [...hand];
    for (const t of [a.start, a.start + 1, a.start + 2]) if (t !== offered) rest.splice(rest.indexOf(t), 1);
  } else return 0;
  // Tras reclamar hay que descartar: el mejor shanten posible
  let after = 99;
  for (const t of new Set(rest)) {
    const r = [...rest]; r.splice(r.indexOf(t), 1);
    after = Math.min(after, shanten(r, meldCount + 1));
  }
  return before - after;
}

function decideClaim(v: PlayerView, level: BotLevel, rng: () => number): Advice {
  const opts = v.hand.myOptions ?? [];
  const win = opts.find((o) => o.type === 'win');
  if (win) return { action: win, reason: '¡Mahjong! La mano está completa y llega al mínimo de puntos.' };
  const offered = v.hand.offered!.tile;
  const plan = valuePlan(v);
  let best: { a: ClaimAction; gain: number } | null = null;
  for (const o of opts) {
    if (o.type === 'pass' || o.type === 'win') continue;
    const gain = claimGain(v, o);
    if (gain <= 0) continue;
    if (level === 'facil') { if (rng() < 0.8) best = best ?? { a: o, gain }; continue; }
    const fitsPlan = isHonor(offered) ? isValueHonor(v, offered) || plan.suit !== null : plan.suit === suitOf(offered);
    if (o.type === 'chow' && !(fitsPlan || (level === 'medio' && rng() < 0.3))) continue;
    if ((o.type === 'pung' || o.type === 'kong') && !(fitsPlan || isValueHonor(v, offered) || level === 'medio')) continue;
    if (!best || gain > best.gain) best = { a: o, gain };
  }
  if (best) {
    const what = best.a.type === 'chow' ? 'un chow' : best.a.type === 'pung' ? 'un pung' : 'un kong';
    return { action: best.a, reason: `Conviene ${what}: te acerca a ganar.` };
  }
  return { action: { type: 'pass' }, reason: 'Mejor pasar: reclamar no te acerca a una mano de 8 puntos.' };
}

function describeTile(t: Tile): string {
  const suits = ['caracteres', 'círculos', 'bambú'];
  if (isSuited(t)) return `${(t % 9) + 1} de ${suits[suitOf(t)]}`;
  if (isWind(t)) return ['Este', 'Sur', 'Oeste', 'Norte'][t - 27];
  return ['Dragón rojo', 'Dragón verde', 'Dragón blanco'][t - 31];
}

/** Decide la jugada de una máquina (o la sugerencia del tutor con nivel 'dificil'). */
export function decide(v: PlayerView, level: BotLevel, seed = Date.now()): Advice {
  const rng = createRng(seed);
  const legal = v.legal;
  if (legal.length === 0) throw new Error('No hay acciones');
  if (v.hand.phase === 'claims' || v.hand.phase === 'robKong') return decideClaim(v, level, rng);

  if (legal.some((a) => a.type === 'selfWin')) {
    return { action: { type: 'selfWin' }, reason: '¡Mahjong por autorobo! La mano está completa y llega al mínimo.' };
  }
  const meldCount = v.hand.melds[v.seat].length;
  for (const a of legal) {
    if (a.type !== 'concealedKong' && a.type !== 'addKong') continue;
    const rest = v.hand.myHand.filter((x) => x !== a.tile);
    const keeps = shanten(rest, meldCount + 1) <= shanten(v.hand.myHand.slice(0, -1), meldCount);
    if (level === 'facil' ? rng() < 0.5 : keeps) {
      return { action: a, reason: 'Kong: cuatro iguales suman puntos y te dan una ficha extra.' };
    }
  }

  const d = pickDiscard(v, level, rng);
  let reason: string;
  if (d.shanten === 0) {
    reason = d.validWaits > 0
      ? `Descarta ${describeTile(d.tile)}: quedas a una ficha de ganar con una mano que llega a 8 puntos.`
      : `Descarta ${describeTile(d.tile)}: quedas a una ficha, aunque aún te falta valor para llegar a 8 puntos.`;
  } else {
    reason = `Descarta ${describeTile(d.tile)}: te quedan ${d.shanten} pasos para estar a una ficha de ganar y ${d.useful} fichas que te ayudan.`;
  }
  return { action: { type: 'discard', tile: d.tile }, reason };
}
