import {
  HONORS,
  NUM_PLAYING_TYPES,
  ORPHANS,
  isSuited,
  rankOf,
  tileOf,
  toCounts,
  type Tile,
} from './tiles.ts';

/**
 * Detección de mano ganadora (forma), sin puntuar.
 * El mínimo de 8 puntos se comprueba después, en el módulo de puntuación.
 */

export type MeldKind = 'chow' | 'pung' | 'kong';

export interface Meld {
  kind: MeldKind;
  /** Para chow, la ficha más baja; para pung/kong, la ficha repetida. */
  tile: Tile;
  /** true si se formó sin descartes ajenos (kong oculto o grupo de la mano). */
  concealed: boolean;
}

export type WinForm =
  | { type: 'standard'; pair: Tile; sets: Meld[] }
  | { type: 'sevenPairs'; pairs: Tile[] }
  | { type: 'thirteenOrphans'; pair: Tile }
  | { type: 'honorsAndKnitted'; greater: boolean }
  | { type: 'knittedStraight'; suitOrder: number[]; pair: Tile; sets: Meld[] };

/** Las 6 formas de repartir 147 / 258 / 369 entre los tres palos. */
const KNITTED_ORDERS: number[][] = [
  [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
];

/** Las 9 fichas de una escalera knitted para un orden de palos dado. */
export function knittedTiles(order: readonly number[]): Tile[] {
  const out: Tile[] = [];
  order.forEach((suit, i) => {
    for (const r of [1 + i, 4 + i, 7 + i]) out.push(tileOf(suit, r));
  });
  return out;
}

/** Todas las formas de partir `counts` en exactamente `needSets` grupos (pung o chow). */
function decomposeSets(counts: number[], needSets: number): Meld[][] {
  if (needSets === 0) return counts.every((c) => c === 0) ? [[]] : [];
  const first = counts.findIndex((c) => c > 0);
  if (first < 0) return [];
  const results: Meld[][] = [];

  if (counts[first] >= 3) {
    counts[first] -= 3;
    for (const rest of decomposeSets(counts, needSets - 1)) {
      results.push([{ kind: 'pung', tile: first, concealed: true }, ...rest]);
    }
    counts[first] += 3;
  }
  if (isSuited(first) && rankOf(first) <= 7 && counts[first + 1] > 0 && counts[first + 2] > 0) {
    counts[first]--; counts[first + 1]--; counts[first + 2]--;
    for (const rest of decomposeSets(counts, needSets - 1)) {
      results.push([{ kind: 'chow', tile: first, concealed: true }, ...rest]);
    }
    counts[first]++; counts[first + 1]++; counts[first + 2]++;
  }
  return results;
}

/** Todas las formas "4 grupos + pareja" de unas fichas ocultas, dado cuántos grupos faltan. */
function decomposeStandard(counts: number[], needSets: number): { pair: Tile; sets: Meld[] }[] {
  const results: { pair: Tile; sets: Meld[] }[] = [];
  for (let t = 0; t < NUM_PLAYING_TYPES; t++) {
    if (counts[t] < 2) continue;
    counts[t] -= 2;
    for (const sets of decomposeSets(counts, needSets)) results.push({ pair: t, sets });
    counts[t] += 2;
  }
  return results;
}

function isSevenPairs(counts: readonly number[]): Tile[] | null {
  const pairs: Tile[] = [];
  for (let t = 0; t < NUM_PLAYING_TYPES; t++) {
    const c = counts[t];
    if (c % 2 !== 0) return null;
    for (let i = 0; i < c / 2; i++) pairs.push(t);
  }
  return pairs.length === 7 ? pairs : null;
}

function thirteenOrphansPair(counts: readonly number[]): Tile | null {
  let pair: Tile | null = null;
  for (let t = 0; t < NUM_PLAYING_TYPES; t++) {
    const c = counts[t];
    if (!ORPHANS.includes(t)) {
      if (c > 0) return null;
      continue;
    }
    if (c === 0 || c > 2) return null;
    if (c === 2) {
      if (pair !== null) return null;
      pair = t;
    }
  }
  return pair;
}

function honorsAndKnitted(counts: readonly number[]): { greater: boolean } | null {
  if (counts.some((c) => c > 1)) return null;
  for (const order of KNITTED_ORDERS) {
    const allowed = new Set<Tile>([...knittedTiles(order), ...HONORS]);
    let ok = true;
    for (let t = 0; t < NUM_PLAYING_TYPES; t++) {
      if (counts[t] && !allowed.has(t)) { ok = false; break; }
    }
    if (ok) return { greater: HONORS.every((h) => counts[h] === 1) };
  }
  return null;
}

/**
 * Formas ganadoras posibles.
 * @param concealed fichas ocultas en la mano, incluida la ficha con la que se gana.
 * @param melds grupos ya declarados (expuestos o kongs ocultos).
 */
export function winForms(concealed: readonly Tile[], melds: readonly Meld[] = []): WinForm[] {
  if (melds.length > 4) return [];
  if (concealed.length + melds.length * 3 !== 14) return [];
  const counts = toCounts(concealed);
  const needSets = 4 - melds.length;
  const forms: WinForm[] = [];

  for (const d of decomposeStandard(counts, needSets)) {
    forms.push({ type: 'standard', pair: d.pair, sets: [...melds, ...d.sets] });
  }

  if (melds.length === 0) {
    const pairs = isSevenPairs(counts);
    if (pairs) forms.push({ type: 'sevenPairs', pairs });
    const op = thirteenOrphansPair(counts);
    if (op !== null) forms.push({ type: 'thirteenOrphans', pair: op });
    const hk = honorsAndKnitted(counts);
    if (hk) forms.push({ type: 'honorsAndKnitted', greater: hk.greater });
  }

  if (melds.length <= 1) {
    for (const order of KNITTED_ORDERS) {
      const kt = knittedTiles(order);
      if (!kt.every((t) => counts[t] > 0)) continue;
      for (const t of kt) counts[t]--;
      for (const d of decomposeStandard(counts, needSets - 3)) {
        forms.push({ type: 'knittedStraight', suitOrder: order, pair: d.pair, sets: [...melds, ...d.sets] });
      }
      for (const t of kt) counts[t]++;
    }
  }
  return forms;
}

export function isWinningShape(concealed: readonly Tile[], melds: readonly Meld[] = []): boolean {
  return winForms(concealed, melds).length > 0;
}

/** Cuántas copias de una ficha tiene ya el jugador (mano + grupos declarados). */
function ownCopies(t: Tile, concealed: readonly Tile[], melds: readonly Meld[]): number {
  let n = concealed.filter((x) => x === t).length;
  for (const m of melds) {
    if (m.kind === 'chow') { if (t >= m.tile && t <= m.tile + 2) n++; }
    else if (m.tile === t) n += m.kind === 'kong' ? 4 : 3;
  }
  return n;
}

/**
 * Fichas que completarían la mano (la "espera"). Mano de 13 + grupos.
 * Excluye fichas de las que el jugador ya tiene las 4 copias.
 */
export function waitingTiles(concealed: readonly Tile[], melds: readonly Meld[] = []): Tile[] {
  const waits: Tile[] = [];
  for (let t = 0; t < NUM_PLAYING_TYPES; t++) {
    if (ownCopies(t, concealed, melds) >= 4) continue;
    if (isWinningShape([...concealed, t], melds)) waits.push(t);
  }
  return waits;
}

/** Fichas de un grupo, útil para pintar y para puntuar. */
export function meldTiles(m: Meld): Tile[] {
  if (m.kind === 'chow') return [m.tile, m.tile + 1, m.tile + 2];
  return new Array<Tile>(m.kind === 'kong' ? 4 : 3).fill(m.tile);
}
