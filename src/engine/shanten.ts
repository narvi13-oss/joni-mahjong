import { NUM_PLAYING_TYPES, ORPHANS, isSuited, suitOf, toCounts, type Tile } from './tiles.ts';

/**
 * Shanten: cuántas fichas faltan para estar a una de ganar (tenpai = 0, completa = -1).
 * Se calcula para la forma estándar (con los grupos ya declarados), siete parejas
 * y trece huérfanos, y se devuelve el mínimo.
 */

type Combo = [number, number, number]; // [grupos, parciales, cabeza]

const suitCache = new Map<string, Combo[]>();

/** Todas las combinaciones (grupos, parciales, cabeza) alcanzables en un palo. Con caché. */
function suitCombos(pattern: number[]): Combo[] {
  const key = pattern.join('');
  const hit = suitCache.get(key);
  if (hit) return hit;
  const found = new Map<string, Combo>();
  const c = [...pattern];
  const dfs = (i: number, m: number, t: number, p: number) => {
    while (i < 9 && c[i] === 0) i++;
    if (i >= 9) { found.set(`${m},${t},${p}`, [m, t, p]); return; }
    if (c[i] >= 3) { c[i] -= 3; dfs(i, m + 1, t, p); c[i] += 3; }
    if (i <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; dfs(i, m + 1, t, p); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2) {
      c[i] -= 2;
      if (p === 0) dfs(i, m, t, 1);
      dfs(i, m, t + 1, p);
      c[i] += 2;
    }
    if (i <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; dfs(i, m, t + 1, p); c[i]++; c[i + 1]++; }
    if (i <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; dfs(i, m, t + 1, p); c[i]++; c[i + 2]++; }
    c[i]--; dfs(i, m, t, p); c[i]++;
  };
  dfs(0, 0, 0, 0);
  // Quitar combinaciones dominadas
  const all = [...found.values()];
  const pareto = all.filter((a) => !all.some((b) => b !== a && b[0] >= a[0] && b[1] >= a[1] && b[2] >= a[2] && (b[0] > a[0] || b[1] > a[1] || b[2] > a[2])));
  if (suitCache.size > 20000) suitCache.clear();
  suitCache.set(key, pareto);
  return pareto;
}

function standardShanten(counts: number[], needSets: number): number {
  // Honores: solo pungs, parejas o sueltas
  let hm = 0, hp = 0;
  for (let t = 27; t < 34; t++) {
    if (counts[t] >= 3) hm++;
    else if (counts[t] === 2) hp++;
  }
  const honorCombos: Combo[] = hp > 0 ? [[hm, hp, 0], [hm, hp - 1, 1]] : [[hm, 0, 0]];
  const suits = [0, 1, 2].map((s) => suitCombos(counts.slice(s * 9, s * 9 + 9)));
  let best = 2 * needSets;
  for (const a of suits[0]) for (const b of suits[1]) for (const d of suits[2]) for (const h of honorCombos) {
    const p = a[2] + b[2] + d[2] + h[2];
    if (p > 1) continue;
    const m = Math.min(needSets, a[0] + b[0] + d[0] + h[0]);
    const t = Math.min(a[1] + b[1] + d[1] + h[1], needSets - m);
    const s = 2 * needSets - 2 * m - t - p;
    if (s < best) best = s;
  }
  return best;
}

function sevenPairsShanten(counts: number[]): number {
  let pairs = 0, kinds = 0;
  for (const n of counts) { if (n >= 2) pairs++; if (n >= 1) kinds++; }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

function orphansShanten(counts: number[]): number {
  let kinds = 0, hasPair = false;
  for (const t of ORPHANS) { if (counts[t] >= 1) kinds++; if (counts[t] >= 2) hasPair = true; }
  return 13 - kinds - (hasPair ? 1 : 0);
}

/** Shanten de una mano oculta de 13 (o 14) fichas con `meldCount` grupos declarados. */
export function shanten(concealed: readonly Tile[], meldCount = 0): number {
  const counts = toCounts(concealed);
  let s = standardShanten(counts, 4 - meldCount);
  if (meldCount === 0) {
    s = Math.min(s, sevenPairsShanten(counts), orphansShanten(counts));
  }
  return s;
}

/**
 * Fichas útiles: para una mano de 13, qué fichas bajan el shanten y cuántas copias
 * quedan sin ver (según `unseen`, array de 34 con las copias que el jugador no ve).
 */
export function usefulTiles(concealed: readonly Tile[], meldCount: number, unseen: readonly number[]): { tiles: Tile[]; count: number } {
  const base = shanten(concealed, meldCount);
  const tiles: Tile[] = [];
  let count = 0;
  const near = new Set<Tile>();
  for (const x of concealed) {
    near.add(x);
    if (isSuited(x)) for (let d = -2; d <= 2; d++) { const y = x + d; if (y >= 0 && y < 27 && suitOf(y) === suitOf(x)) near.add(y); }
  }
  if (meldCount === 0) { for (const o of ORPHANS) near.add(o); if (new Set(concealed).size < 7) for (let t = 0; t < NUM_PLAYING_TYPES; t++) near.add(t); }
  for (const t of near) {
    if (unseen[t] <= 0) continue;
    if (shanten([...concealed, t], meldCount) < base) { tiles.push(t); count += unseen[t]; }
  }
  return { tiles, count };
}
