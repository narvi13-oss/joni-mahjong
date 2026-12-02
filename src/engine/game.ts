import { WINDS, isFlower, type Tile } from './tiles.ts';
import { createRng, fullTileSet, shuffle } from './wall.ts';
import { meldTiles, winForms, type Meld } from './win.ts';
import { scoreHand, settlement, type ScoreResult } from './scoring.ts';

/**
 * Partida de Mahjong MCR como máquina de estados pura y serializable (JSON).
 * La usa el modo Single en el móvil y el árbitro del modo Online en el servidor.
 *
 * Asientos fijos 0–3 (sentido de juego 0→1→2→3). La banca rota cada mano.
 * El viento de asiento sale de la posición respecto a la banca.
 */

export interface GameOptions {
  seed: number;
  /** Puntos mínimos para ganar (8 en MCR; 0 en el modo Aprender). */
  minPoints: number;
  /** Número de manos: 16 = partida completa, 4 = partida corta. */
  totalHands: number;
  withFlowers: boolean;
  twoConcealedKongsPoints: number;
}

export const DEFAULT_OPTIONS: GameOptions = {
  seed: 1, minPoints: 8, totalHands: 4, withFlowers: true, twoConcealedKongsPoints: 6,
};

export interface PlayerMeld extends Meld {
  /** Asiento del que se tomó el descarte (null si es oculto o ampliado de la mano). */
  from: number | null;
  /** Ficha reclamada (para pintarla girada). */
  claimed: Tile | null;
}

export type Action =
  | { type: 'discard'; tile: Tile }
  | { type: 'selfWin' }
  | { type: 'concealedKong'; tile: Tile }
  | { type: 'addKong'; tile: Tile }
  | { type: 'pass' }
  | { type: 'win' }
  | { type: 'pung' }
  | { type: 'kong' }
  | { type: 'chow'; start: Tile };

export type ClaimAction = Extract<Action, { type: 'pass' | 'win' | 'pung' | 'kong' | 'chow' }>;

export interface HandResult {
  winner: number | null;
  discarder: number | null;
  selfDrawn: boolean;
  winningTile: Tile | null;
  score: ScoreResult | null;
  deltas: number[];
}

export interface HandState {
  number: number;
  dealer: number;
  prevalentWind: Tile;
  wall: Tile[];
  hands: Tile[][];
  melds: PlayerMeld[][];
  flowers: Tile[][];
  discards: Tile[][];
  turn: number;
  phase: 'discard' | 'claims' | 'robKong' | 'ended';
  /** Ficha recién robada por el jugador en turno (null si viene de reclamar). */
  drawn: Tile | null;
  drawnFromKong: boolean;
  /** Último descarte o ficha con la que se amplió un kong (fase de reclamos). */
  offered: { tile: Tile; by: number } | null;
  /** Opciones de cada asiento en la fase de reclamos y lo que ha respondido. */
  claimOptions: (ClaimAction[] | null)[];
  claimResponses: (ClaimAction | null)[];
  result: HandResult | null;
  log: string[];
}

export interface GameState {
  options: GameOptions;
  scores: number[];
  hand: HandState;
  handsPlayed: number;
  finished: boolean;
  history: HandResult[];
}

const next = (seat: number, n = 1) => (seat + n) % 4;
const sortTiles = (h: Tile[]) => h.sort((a, b) => a - b);
const removeOne = (arr: Tile[], t: Tile) => {
  const i = arr.indexOf(t);
  if (i < 0) throw new Error(`No tienes esa ficha (${t})`);
  arr.splice(i, 1);
};
const countOf = (arr: readonly Tile[], t: Tile) => arr.filter((x) => x === t).length;

export function seatWind(hand: { dealer: number }, seat: number): Tile {
  return WINDS[(seat - hand.dealer + 4) % 4];
}

// ---------------- creación ----------------

export function newGame(opts: Partial<GameOptions> = {}): GameState {
  const options = { ...DEFAULT_OPTIONS, ...opts };
  return {
    options,
    scores: [0, 0, 0, 0],
    hand: dealNewHand(options, 0, 0),
    handsPlayed: 0,
    finished: false,
    history: [],
  };
}

function dealNewHand(options: GameOptions, number: number, dealer: number): HandState {
  const rng = createRng((options.seed * 7919 + number * 104729) >>> 0);
  const wall = shuffle(fullTileSet(options.withFlowers), rng);
  const hands: Tile[][] = [[], [], [], []];
  const flowers: Tile[][] = [[], [], [], []];
  const seats = [0, 1, 2, 3].map((i) => next(dealer, i));
  for (let r = 0; r < 3; r++) for (const s of seats) for (let i = 0; i < 4; i++) hands[s].push(wall.shift()!);
  for (const s of seats) hands[s].push(wall.shift()!);
  const dealerExtra = wall.shift()!;
  hands[dealer].push(dealerExtra);
  // Flores: la banca primero, luego en orden, hasta que nadie tenga
  let changed = true;
  while (changed) {
    changed = false;
    for (const s of seats) {
      let i: number;
      while ((i = hands[s].findIndex(isFlower)) >= 0) {
        flowers[s].push(hands[s][i]);
        hands[s].splice(i, 1, wall.pop()!);
        changed = true;
      }
    }
  }
  const dealerDrawn = hands[dealer][hands[dealer].length - 1];
  hands.forEach(sortTiles);
  return {
    number,
    dealer,
    prevalentWind: WINDS[Math.floor(number / 4) % 4],
    wall,
    hands,
    melds: [[], [], [], []],
    flowers,
    discards: [[], [], [], []],
    turn: dealer,
    phase: 'discard',
    drawn: dealerDrawn,
    drawnFromKong: false,
    offered: null,
    claimOptions: [null, null, null, null],
    claimResponses: [null, null, null, null],
    result: null,
    log: [],
  };
}

// ---------------- consultas ----------------

/** Copias visibles de una ficha en la mesa (descartes y grupos expuestos). */
function visibleCopies(h: HandState, t: Tile): number {
  let n = 0;
  for (const d of h.discards) n += countOf(d, t);
  for (const ms of h.melds) for (const m of ms) if (!(m.kind === 'kong' && m.concealed)) n += countOf(meldTiles(m), t);
  return n;
}

/** Puntuación si `seat` ganase con `tile` (ya incluida en su mano o no). */
export function evaluateWin(
  g: GameState, seat: number, tile: Tile,
  ctx: { selfDrawn: boolean; robbingKong?: boolean; alreadyInHand?: boolean },
): ScoreResult | null {
  const h = g.hand;
  const concealed = ctx.alreadyInHand ? [...h.hands[seat]] : [...h.hands[seat], tile];
  const melds = h.melds[seat];
  if (winForms(concealed, melds).length === 0) return null;
  // Copias a la vista sin contar la propia ganadora (si es descarte, está en el río).
  let visible = visibleCopies(h, tile);
  if (!ctx.selfDrawn && !ctx.robbingKong) visible -= 1;
  return scoreHand({
    concealed,
    melds,
    winningTile: tile,
    selfDrawn: ctx.selfDrawn,
    seatWind: seatWind(h, seat),
    prevalentWind: h.prevalentWind,
    flowers: h.flowers[seat].length,
    lastTileOfWall: h.wall.length === 0,
    kongReplacement: ctx.selfDrawn && h.drawnFromKong,
    robbingKong: ctx.robbingKong ?? false,
    winningTileLastCopy: visible >= 3,
    twoConcealedKongsPoints: g.options.twoConcealedKongsPoints,
  });
}

function canWinWith(g: GameState, seat: number, tile: Tile, selfDrawn: boolean, robbingKong = false): boolean {
  const s = evaluateWin(g, seat, tile, { selfDrawn, robbingKong, alreadyInHand: selfDrawn });
  return !!s && s.points >= g.options.minPoints;
}

function chowStarts(hand: Tile[], tile: Tile): Tile[] {
  if (tile >= 27) return [];
  const rank = (tile % 9) + 1;
  const out: Tile[] = [];
  for (const start of [tile - 2, tile - 1, tile]) {
    const sr = rank - (tile - start);
    if (sr < 1 || sr > 7) continue;
    const need = [start, start + 1, start + 2].filter((x) => x !== tile);
    if (need.every((x) => hand.includes(x))) out.push(start);
  }
  return out;
}

/** Acciones legales de un asiento en el estado actual. */
export function legalActions(g: GameState, seat: number): Action[] {
  const h = g.hand;
  if (g.finished || h.phase === 'ended') return [];
  if (h.phase === 'discard') {
    if (seat !== h.turn) return [];
    const acts: Action[] = [];
    const hand = h.hands[seat];
    if (h.drawn !== null && canWinWith(g, seat, h.drawn, true)) acts.push({ type: 'selfWin' });
    if (h.drawn !== null && h.wall.length > 0) {
      for (const t of new Set(hand)) if (countOf(hand, t) === 4) acts.push({ type: 'concealedKong', tile: t });
      for (const m of h.melds[seat]) {
        if (m.kind === 'pung' && hand.includes(m.tile)) acts.push({ type: 'addKong', tile: m.tile });
      }
    }
    for (const t of new Set(hand)) acts.push({ type: 'discard', tile: t });
    return acts;
  }
  if (h.phase === 'claims' || h.phase === 'robKong') {
    const opts = h.claimOptions[seat];
    if (!opts || h.claimResponses[seat]) return [];
    return opts;
  }
  return [];
}

/** Quién tiene que actuar ahora (uno en fase de descarte; varios en reclamos). */
export function pendingSeats(g: GameState): number[] {
  const h = g.hand;
  if (g.finished || h.phase === 'ended') return [];
  if (h.phase === 'discard') return [h.turn];
  return [0, 1, 2, 3].filter((s) => h.claimOptions[s] && !h.claimResponses[s]);
}

// ---------------- transiciones ----------------

function drawFor(h: HandState, seat: number, fromBack: boolean, flowersEnabled: boolean): boolean {
  // Devuelve false si el muro se ha agotado.
  let fromKong = fromBack;
  for (;;) {
    if (h.wall.length === 0) return false;
    const t = fromBack ? h.wall.pop()! : h.wall.shift()!;
    if (flowersEnabled && isFlower(t)) {
      h.flowers[seat].push(t);
      h.log.push(`${seat} saca flor`);
      fromBack = true; // reposición por detrás (no cuenta como kong)
      continue;
    }
    h.hands[seat].push(t);
    sortTiles(h.hands[seat]);
    h.drawn = t;
    h.drawnFromKong = fromKong;
    h.turn = seat;
    h.phase = 'discard';
    h.offered = null;
    return true;
  }
}

function endHand(g: GameState, result: HandResult) {
  const h = g.hand;
  h.phase = 'ended';
  h.result = result;
  result.deltas.forEach((d, i) => (g.scores[i] += d));
  g.history.push(result);
  g.handsPlayed++;
  if (g.handsPlayed >= g.options.totalHands) g.finished = true;
}

function exhaustiveDraw(g: GameState) {
  g.hand.log.push('Mano nula: se acabó el muro');
  endHand(g, { winner: null, discarder: null, selfDrawn: false, winningTile: null, score: null, deltas: [0, 0, 0, 0] });
}

/** Empieza la siguiente mano (la banca pasa al siguiente, gane quien gane). */
export function nextHand(state: GameState): GameState {
  const g = structuredClone(state);
  if (g.finished) return g;
  g.hand = dealNewHand(g.options, g.handsPlayed, next(g.hand.dealer));
  return g;
}

function openClaims(g: GameState, tile: Tile, by: number, robKong: boolean) {
  const h = g.hand;
  h.offered = { tile, by };
  h.phase = robKong ? 'robKong' : 'claims';
  h.claimOptions = [null, null, null, null];
  h.claimResponses = [null, null, null, null];
  for (let s = 0; s < 4; s++) {
    if (s === by) continue;
    const opts: ClaimAction[] = [];
    if (canWinWith(g, s, tile, false, robKong)) opts.push({ type: 'win' });
    if (!robKong && h.wall.length > 0) {
      const hand = h.hands[s];
      const n = countOf(hand, tile);
      if (n >= 2) opts.push({ type: 'pung' });
      if (n >= 3) opts.push({ type: 'kong' });
      if (s === next(by)) for (const start of chowStarts(hand, tile)) opts.push({ type: 'chow', start });
    }
    if (opts.length) { opts.push({ type: 'pass' }); h.claimOptions[s] = opts; }
  }
  if (h.claimOptions.every((o) => o === null)) resolveClaims(g);
}

function resolveClaims(g: GameState) {
  const h = g.hand;
  const offered = h.offered!;
  const by = offered.by;
  const order = [1, 2, 3].map((i) => next(by, i));
  const resp = (s: number) => h.claimResponses[s];

  const winner = order.find((s) => resp(s)?.type === 'win');
  if (winner !== undefined) {
    const robbing = h.phase === 'robKong';
    const score = evaluateWin(g, winner, offered.tile, { selfDrawn: false, robbingKong: robbing })!;
    h.hands[winner].push(offered.tile);
    sortTiles(h.hands[winner]);
    if (robbing) {
      // La ficha vuelve a ser pung para quien intentaba el kong
      const m = h.melds[by].find((x) => x.kind === 'kong' && x.tile === offered.tile && !x.concealed);
      if (m) m.kind = 'pung';
    } else {
      h.discards[by].pop();
    }
    h.log.push(`${winner} gana con el descarte de ${by}`);
    endHand(g, {
      winner, discarder: by, selfDrawn: false, winningTile: offered.tile, score,
      deltas: settlement(winner, by, score.total),
    });
    return;
  }

  if (h.phase === 'robKong') {
    // Nadie roba el kong: quien lo amplió roba reposición
    if (!drawFor(h, by, true, g.options.withFlowers)) exhaustiveDraw(g);
    return;
  }

  const pungSeat = order.find((s) => resp(s)?.type === 'pung' || resp(s)?.type === 'kong');
  if (pungSeat !== undefined) {
    const a = resp(pungSeat)!;
    const isKong = a.type === 'kong';
    const hand = h.hands[pungSeat];
    for (let i = 0; i < (isKong ? 3 : 2); i++) removeOne(hand, offered.tile);
    h.discards[by].pop();
    h.melds[pungSeat].push({ kind: isKong ? 'kong' : 'pung', tile: offered.tile, concealed: false, from: by, claimed: offered.tile });
    h.log.push(`${pungSeat} ${isKong ? 'kong' : 'pung'}`);
    if (isKong) {
      if (!drawFor(h, pungSeat, true, g.options.withFlowers)) exhaustiveDraw(g);
    } else {
      h.turn = pungSeat; h.phase = 'discard'; h.drawn = null; h.drawnFromKong = false; h.offered = null;
    }
    return;
  }

  const chowSeat = next(by);
  const ca = resp(chowSeat);
  if (ca?.type === 'chow') {
    const hand = h.hands[chowSeat];
    for (const t of [ca.start, ca.start + 1, ca.start + 2]) if (t !== offered.tile) removeOne(hand, t);
    h.discards[by].pop();
    h.melds[chowSeat].push({ kind: 'chow', tile: ca.start, concealed: false, from: by, claimed: offered.tile });
    h.log.push(`${chowSeat} chow`);
    h.turn = chowSeat; h.phase = 'discard'; h.drawn = null; h.drawnFromKong = false; h.offered = null;
    return;
  }

  // Nadie reclama: roba el siguiente
  if (!drawFor(h, next(by), false, g.options.withFlowers)) exhaustiveDraw(g);
}

function sameAction(a: Action, b: Action): boolean {
  if (a.type !== b.type) return false;
  if ('tile' in a && 'tile' in b) return a.tile === b.tile;
  if (a.type === 'chow' && b.type === 'chow') return a.start === b.start;
  return true;
}

/** Aplica una acción y devuelve el nuevo estado. Lanza un error si no es legal. */
export function applyAction(state: GameState, seat: number, action: Action): GameState {
  const legal = legalActions(state, seat);
  if (!legal.some((a) => sameAction(a, action))) {
    throw new Error(`Acción no permitida para ${seat}: ${JSON.stringify(action)}`);
  }
  const g = structuredClone(state);
  const h = g.hand;

  switch (action.type) {
    case 'discard': {
      removeOne(h.hands[seat], action.tile);
      h.discards[seat].push(action.tile);
      h.drawn = null;
      h.drawnFromKong = false;
      h.log.push(`${seat} descarta ${action.tile}`);
      openClaims(g, action.tile, seat, false);
      break;
    }
    case 'selfWin': {
      const tile = h.drawn!;
      const score = evaluateWin(g, seat, tile, { selfDrawn: true, alreadyInHand: true })!;
      h.log.push(`${seat} gana por autorobo`);
      endHand(g, { winner: seat, discarder: null, selfDrawn: true, winningTile: tile, score, deltas: settlement(seat, null, score.total) });
      break;
    }
    case 'concealedKong': {
      for (let i = 0; i < 4; i++) removeOne(h.hands[seat], action.tile);
      h.melds[seat].push({ kind: 'kong', tile: action.tile, concealed: true, from: null, claimed: null });
      h.log.push(`${seat} kong oculto`);
      if (!drawFor(h, seat, true, g.options.withFlowers)) exhaustiveDraw(g);
      break;
    }
    case 'addKong': {
      removeOne(h.hands[seat], action.tile);
      const m = h.melds[seat].find((x) => x.kind === 'pung' && x.tile === action.tile)!;
      m.kind = 'kong';
      h.drawn = null;
      h.log.push(`${seat} amplía a kong`);
      openClaims(g, action.tile, seat, true);
      break;
    }
    default: {
      h.claimResponses[seat] = action;
      if (h.claimOptions.every((o, s) => !o || h.claimResponses[s])) resolveClaims(g);
    }
  }
  return g;
}

/** Vista de la partida para un jugador: sin manos ajenas ni muro. */
export interface PlayerView {
  seat: number;
  options: GameOptions;
  scores: number[];
  handsPlayed: number;
  finished: boolean;
  hand: Omit<HandState, 'wall' | 'hands' | 'claimOptions' | 'claimResponses'> & {
    wallCount: number;
    myHand: Tile[];
    handCounts: number[];
    /** Manos de todos (solo al terminar la mano). */
    revealed: Tile[][] | null;
    myOptions: ClaimAction[] | null;
    waitingOn: number[];
  };
  legal: Action[];
}

export function playerView(g: GameState, seat: number): PlayerView {
  const h = g.hand;
  const { wall, hands, claimOptions, claimResponses, ...rest } = h;
  return {
    seat,
    options: g.options,
    scores: g.scores,
    handsPlayed: g.handsPlayed,
    finished: g.finished,
    hand: {
      ...rest,
      wallCount: wall.length,
      myHand: hands[seat],
      handCounts: hands.map((x) => x.length),
      revealed: h.phase === 'ended' ? hands : null,
      myOptions: claimResponses[seat] ? null : claimOptions[seat],
      waitingOn: pendingSeats(g),
    },
    legal: legalActions(g, seat),
  };
}

