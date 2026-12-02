import {
  isDragon, isHonor, isSuited, isTerminal, isTerminalOrHonor, isWind,
  rankOf, suitOf, toCounts, type Tile,
} from './tiles.ts';
import { meldTiles, waitingTiles, winForms, type Meld, type WinForm } from './win.ts';

/**
 * Puntuación MCR: las 81 combinaciones (番), con los principios de no repetir,
 * no separar, no identidad y "account-once" para las combinaciones entre grupos.
 * Se prueban todas las formas de leer la mano y se queda la de más puntos.
 */

export type FanId =
  | 'bigFourWinds' | 'bigThreeDragons' | 'allGreen' | 'nineGates' | 'fourKongs' | 'sevenShiftedPairs' | 'thirteenOrphans'
  | 'allTerminals' | 'littleFourWinds' | 'littleThreeDragons' | 'allHonors' | 'fourConcealedPungs' | 'pureTerminalChows'
  | 'quadrupleChow' | 'fourPureShiftedPungs'
  | 'fourPureShiftedChows' | 'threeKongs' | 'allTerminalsHonors'
  | 'sevenPairs' | 'greaterHonorsKnitted' | 'allEvenPungs' | 'fullFlush' | 'pureTripleChow' | 'pureShiftedPungs'
  | 'upperTiles' | 'middleTiles' | 'lowerTiles'
  | 'pureStraight' | 'threeSuitedTerminalChows' | 'pureShiftedChows' | 'allFives' | 'triplePung' | 'threeConcealedPungs'
  | 'lesserHonorsKnitted' | 'knittedStraight' | 'upperFour' | 'lowerFour' | 'bigThreeWinds'
  | 'mixedStraight' | 'reversibleTiles' | 'mixedTripleChow' | 'mixedShiftedPungs' | 'chickenHand' | 'lastTileDraw'
  | 'lastTileClaim' | 'outWithReplacement' | 'robbingKong' | 'twoConcealedKongs'
  | 'allPungs' | 'halfFlush' | 'mixedShiftedChows' | 'allTypes' | 'meldedHand' | 'twoDragonPungs'
  | 'outsideHand' | 'fullyConcealed' | 'twoMeldedKongs' | 'lastTile'
  | 'dragonPung' | 'prevalentWind' | 'seatWind' | 'concealedHand' | 'allChows' | 'tileHog' | 'doublePung'
  | 'twoConcealedPungs' | 'concealedKong' | 'allSimples'
  | 'pureDoubleChow' | 'mixedDoubleChow' | 'shortStraight' | 'twoTerminalChows' | 'pungTerminalsHonors' | 'meldedKong'
  | 'oneVoidedSuit' | 'noHonors' | 'edgeWait' | 'closedWait' | 'singleWait' | 'selfDrawn' | 'flowers';

export interface FanInfo { points: number; name: string; zh: string }

export const FANS: Record<FanId, FanInfo> = {
  bigFourWinds: { points: 88, name: 'Cuatro vientos grandes', zh: '大四喜' },
  bigThreeDragons: { points: 88, name: 'Tres dragones grandes', zh: '大三元' },
  allGreen: { points: 88, name: 'Todo verde', zh: '绿一色' },
  nineGates: { points: 88, name: 'Nueve puertas', zh: '九莲宝灯' },
  fourKongs: { points: 88, name: 'Cuatro kongs', zh: '四杠' },
  sevenShiftedPairs: { points: 88, name: 'Siete parejas seguidas', zh: '连七对' },
  thirteenOrphans: { points: 88, name: 'Trece huérfanos', zh: '十三幺' },
  allTerminals: { points: 64, name: 'Todo terminales', zh: '清幺九' },
  littleFourWinds: { points: 64, name: 'Cuatro vientos pequeños', zh: '小四喜' },
  littleThreeDragons: { points: 64, name: 'Tres dragones pequeños', zh: '小三元' },
  allHonors: { points: 64, name: 'Todo honores', zh: '字一色' },
  fourConcealedPungs: { points: 64, name: 'Cuatro pungs ocultos', zh: '四暗刻' },
  pureTerminalChows: { points: 64, name: 'Doble escalera terminal pura', zh: '一色双龙会' },
  quadrupleChow: { points: 48, name: 'Cuatro chows idénticos', zh: '一色四同顺' },
  fourPureShiftedPungs: { points: 48, name: 'Cuatro pungs escalonados', zh: '一色四节高' },
  fourPureShiftedChows: { points: 32, name: 'Cuatro chows escalonados', zh: '一色四步高' },
  threeKongs: { points: 32, name: 'Tres kongs', zh: '三杠' },
  allTerminalsHonors: { points: 32, name: 'Todo terminales y honores', zh: '混幺九' },
  sevenPairs: { points: 24, name: 'Siete parejas', zh: '七对' },
  greaterHonorsKnitted: { points: 24, name: 'Siete honores sueltos', zh: '七星不靠' },
  allEvenPungs: { points: 24, name: 'Todo pungs pares', zh: '全双刻' },
  fullFlush: { points: 24, name: 'Un solo palo', zh: '清一色' },
  pureTripleChow: { points: 24, name: 'Tres chows idénticos', zh: '一色三同顺' },
  pureShiftedPungs: { points: 24, name: 'Tres pungs escalonados', zh: '一色三节高' },
  upperTiles: { points: 24, name: 'Todo altas', zh: '全大' },
  middleTiles: { points: 24, name: 'Todo medias', zh: '全中' },
  lowerTiles: { points: 24, name: 'Todo bajas', zh: '全小' },
  pureStraight: { points: 16, name: 'Escalera pura', zh: '清龙' },
  threeSuitedTerminalChows: { points: 16, name: 'Doble escalera terminal mixta', zh: '三色双龙会' },
  pureShiftedChows: { points: 16, name: 'Tres chows escalonados', zh: '一色三步高' },
  allFives: { points: 16, name: 'Todo con cinco', zh: '全带五' },
  triplePung: { points: 16, name: 'Pung triple', zh: '三同刻' },
  threeConcealedPungs: { points: 16, name: 'Tres pungs ocultos', zh: '三暗刻' },
  lesserHonorsKnitted: { points: 12, name: 'Honores y knitted sueltos', zh: '全不靠' },
  knittedStraight: { points: 12, name: 'Escalera knitted', zh: '组合龙' },
  upperFour: { points: 12, name: 'Mayor que cinco', zh: '大于五' },
  lowerFour: { points: 12, name: 'Menor que cinco', zh: '小于五' },
  bigThreeWinds: { points: 12, name: 'Tres vientos grandes', zh: '三风刻' },
  mixedStraight: { points: 8, name: 'Escalera mixta', zh: '花龙' },
  reversibleTiles: { points: 8, name: 'Fichas simétricas', zh: '推不倒' },
  mixedTripleChow: { points: 8, name: 'Tres chows mixtos', zh: '三色三同顺' },
  mixedShiftedPungs: { points: 8, name: 'Pungs mixtos escalonados', zh: '三色三节高' },
  chickenHand: { points: 8, name: 'Mano pollo', zh: '无番和' },
  lastTileDraw: { points: 8, name: 'Última ficha del muro', zh: '妙手回春' },
  lastTileClaim: { points: 8, name: 'Último descarte', zh: '海底捞月' },
  outWithReplacement: { points: 8, name: 'Reposición de kong', zh: '杠上开花' },
  robbingKong: { points: 8, name: 'Robar el kong', zh: '抢杠和' },
  twoConcealedKongs: { points: 6, name: 'Dos kongs ocultos', zh: '双暗杠' },
  allPungs: { points: 6, name: 'Todo pungs', zh: '碰碰和' },
  halfFlush: { points: 6, name: 'Un palo + honores', zh: '混一色' },
  mixedShiftedChows: { points: 6, name: 'Chows mixtos escalonados', zh: '三色三步高' },
  allTypes: { points: 6, name: 'Cinco tipos', zh: '五门齐' },
  meldedHand: { points: 6, name: 'Todo expuesto', zh: '全求人' },
  twoDragonPungs: { points: 6, name: 'Dos pungs de dragón', zh: '双箭刻' },
  outsideHand: { points: 4, name: 'Todo con terminal u honor', zh: '全带幺' },
  fullyConcealed: { points: 4, name: 'Totalmente oculta', zh: '不求人' },
  twoMeldedKongs: { points: 4, name: 'Dos kongs expuestos', zh: '双明杠' },
  lastTile: { points: 4, name: 'Última copia', zh: '和绝张' },
  dragonPung: { points: 2, name: 'Pung de dragón', zh: '箭刻' },
  prevalentWind: { points: 2, name: 'Viento de ronda', zh: '圈风刻' },
  seatWind: { points: 2, name: 'Viento de asiento', zh: '门风刻' },
  concealedHand: { points: 2, name: 'Mano cerrada', zh: '门前清' },
  allChows: { points: 2, name: 'Todo chows', zh: '平和' },
  tileHog: { points: 2, name: 'Cuatro en uno', zh: '四归一' },
  doublePung: { points: 2, name: 'Pung doble', zh: '双同刻' },
  twoConcealedPungs: { points: 2, name: 'Dos pungs ocultos', zh: '双暗刻' },
  concealedKong: { points: 2, name: 'Kong oculto', zh: '暗杠' },
  allSimples: { points: 2, name: 'Todo simples', zh: '断幺' },
  pureDoubleChow: { points: 1, name: 'Chow doble puro', zh: '一般高' },
  mixedDoubleChow: { points: 1, name: 'Chow doble mixto', zh: '喜相逢' },
  shortStraight: { points: 1, name: 'Escalera corta', zh: '连六' },
  twoTerminalChows: { points: 1, name: 'Chows terminales', zh: '老少副' },
  pungTerminalsHonors: { points: 1, name: 'Pung de terminal u honor', zh: '幺九刻' },
  meldedKong: { points: 1, name: 'Kong expuesto', zh: '明杠' },
  oneVoidedSuit: { points: 1, name: 'Falta un palo', zh: '缺一门' },
  noHonors: { points: 1, name: 'Sin honores', zh: '无字' },
  edgeWait: { points: 1, name: 'Espera al borde', zh: '边张' },
  closedWait: { points: 1, name: 'Espera al hueco', zh: '嵌张' },
  singleWait: { points: 1, name: 'Espera única', zh: '单钓将' },
  selfDrawn: { points: 1, name: 'Autorobo', zh: '自摸' },
  flowers: { points: 1, name: 'Flor', zh: '花牌' },
};

/** Lo que una combinación ya incluye (principio de no repetir). */
const EXCLUDES: Partial<Record<FanId, FanId[]>> = {
  bigFourWinds: ['bigThreeWinds', 'littleFourWinds', 'allPungs', 'seatWind', 'prevalentWind', 'pungTerminalsHonors'],
  bigThreeDragons: ['littleThreeDragons', 'twoDragonPungs', 'dragonPung'],
  allGreen: ['halfFlush'],
  nineGates: ['fullFlush', 'concealedHand', 'pungTerminalsHonors', 'noHonors'],
  fourKongs: ['threeKongs', 'twoMeldedKongs', 'meldedKong', 'concealedKong', 'twoConcealedKongs', 'allPungs', 'singleWait'],
  sevenShiftedPairs: ['sevenPairs', 'fullFlush', 'concealedHand', 'fullyConcealed', 'singleWait', 'noHonors'],
  thirteenOrphans: ['allTypes', 'concealedHand', 'fullyConcealed', 'singleWait'],
  allTerminals: ['allTerminalsHonors', 'allPungs', 'pungTerminalsHonors', 'noHonors', 'outsideHand'],
  littleFourWinds: ['bigThreeWinds'],
  littleThreeDragons: ['twoDragonPungs', 'dragonPung'],
  allHonors: ['allTerminalsHonors', 'allPungs', 'pungTerminalsHonors', 'outsideHand'],
  fourConcealedPungs: ['allPungs', 'threeConcealedPungs', 'twoConcealedPungs', 'concealedHand'],
  pureTerminalChows: ['fullFlush', 'allChows', 'pureDoubleChow', 'twoTerminalChows', 'noHonors'],
  quadrupleChow: ['pureTripleChow', 'pureDoubleChow', 'tileHog', 'pureShiftedPungs'],
  fourPureShiftedPungs: ['pureShiftedPungs', 'pureTripleChow', 'allPungs'],
  fourPureShiftedChows: ['pureShiftedChows', 'shortStraight', 'twoTerminalChows'],
  threeKongs: ['twoMeldedKongs', 'meldedKong', 'concealedKong', 'twoConcealedKongs'],
  allTerminalsHonors: ['allPungs', 'pungTerminalsHonors', 'outsideHand'],
  sevenPairs: ['concealedHand', 'fullyConcealed', 'singleWait'],
  greaterHonorsKnitted: ['lesserHonorsKnitted', 'allTypes', 'concealedHand', 'fullyConcealed'],
  lesserHonorsKnitted: ['allTypes', 'concealedHand', 'fullyConcealed'],
  allEvenPungs: ['allPungs', 'allSimples', 'noHonors'],
  fullFlush: ['noHonors'],
  pureTripleChow: ['pureShiftedPungs', 'pureDoubleChow'],
  pureShiftedPungs: ['pureTripleChow'],
  upperTiles: ['upperFour', 'noHonors'],
  middleTiles: ['allSimples', 'noHonors'],
  lowerTiles: ['lowerFour', 'noHonors'],
  threeSuitedTerminalChows: ['allChows', 'mixedDoubleChow', 'twoTerminalChows', 'noHonors'],
  allFives: ['allSimples', 'noHonors'],
  triplePung: ['doublePung'],
  threeConcealedPungs: ['twoConcealedPungs'],
  upperFour: ['noHonors'],
  lowerFour: ['noHonors'],
  reversibleTiles: ['oneVoidedSuit'],
  mixedTripleChow: ['mixedDoubleChow'],
  lastTileDraw: ['selfDrawn'],
  outWithReplacement: ['selfDrawn'],
  robbingKong: ['lastTile'],
  twoConcealedKongs: ['concealedKong', 'twoConcealedPungs'],
  meldedHand: ['singleWait'],
  twoDragonPungs: ['dragonPung'],
  fullyConcealed: ['selfDrawn', 'concealedHand'],
  twoMeldedKongs: ['meldedKong'],
  allSimples: ['noHonors'],
  allChows: ['noHonors'],
};

export interface ScoreInput {
  /** Fichas ocultas, incluida la ficha ganadora. */
  concealed: Tile[];
  /** Grupos declarados (expuestos y kongs ocultos). */
  melds: Meld[];
  winningTile: Tile;
  selfDrawn: boolean;
  seatWind: Tile;
  prevalentWind: Tile;
  flowers?: number;
  /** Ganó con la última ficha del muro (robada o descartada). */
  lastTileOfWall?: boolean;
  /** Ganó con la reposición tras un kong. */
  kongReplacement?: boolean;
  /** Ganó robando la ficha con la que otro ampliaba su pung a kong. */
  robbingKong?: boolean;
  /** Las otras 3 copias de la ficha ganadora ya estaban a la vista. */
  winningTileLastCopy?: boolean;
  /** Valor de "Dos kongs ocultos": 6 (versión china 1998, por defecto) u 8 (reglamento 2006). */
  twoConcealedKongsPoints?: number;
}

export interface FanCount { id: FanId; name: string; zh: string; points: number; count: number }

export interface ScoreResult {
  fans: FanCount[];
  /** Puntos sin flores (los que cuentan para el mínimo de 8). */
  points: number;
  flowers: number;
  /** Puntos + flores: lo que se cobra. */
  total: number;
}

interface ScoredSet { kind: 'chow' | 'pung' | 'kong'; tile: Tile; concealed: boolean; declared: boolean }

type Counter = Map<FanId, number>;
const add = (c: Counter, id: FanId, n = 1) => { if (n > 0) c.set(id, (c.get(id) ?? 0) + n); };

// ---------- combinaciones entre grupos (chows y pungs) ----------

interface PairEdge { a: number; b: number; fan: FanId }

/**
 * Elige el máximo de combinaciones entre parejas de grupos sin ciclos (account-once)
 * y sin repetir la misma combinación sobre un mismo grupo (no identidad).
 * `merged` = grupos ya unidos por una combinación mayor (no se separan).
 */
function bestPairFans(n: number, edges: PairEdge[], merged: number[][]): FanId[] {
  let best: FanId[] = [];
  let bestPts = -1;
  const total = 1 << edges.length;
  for (let mask = 0; mask < total; mask++) {
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    for (const g of merged) for (let i = 1; i < g.length; i++) parent[find(g[i])] = find(g[0]);
    const used = new Set<string>();
    const chosen: FanId[] = [];
    let ok = true;
    for (let e = 0; e < edges.length && ok; e++) {
      if (!(mask & (1 << e))) continue;
      const { a, b, fan } = edges[e];
      const ra = find(a), rb = find(b);
      if (ra === rb) { ok = false; break; }
      if (used.has(`${a}:${fan}`) || used.has(`${b}:${fan}`)) { ok = false; break; }
      parent[ra] = rb;
      used.add(`${a}:${fan}`); used.add(`${b}:${fan}`);
      chosen.push(fan);
    }
    if (!ok) continue;
    const pts = chosen.reduce((s, f) => s + FANS[f].points, 0);
    if (pts > bestPts) { bestPts = pts; best = chosen; }
  }
  return best;
}

function combos<T>(items: T[], k: number): number[][] {
  const out: number[][] = [];
  const rec = (start: number, acc: number[]) => {
    if (acc.length === k) { out.push(acc); return; }
    for (let i = start; i < items.length; i++) rec(i + 1, [...acc, i]);
  };
  rec(0, []);
  return out;
}

function chowFans(chows: ScoredSet[], pair: Tile, c: Counter) {
  const s = chows.map((x) => suitOf(x.tile));
  const r = chows.map((x) => rankOf(x.tile));
  const n = chows.length;

  if (n === 4) {
    const sameSuit = s.every((v) => v === s[0]);
    const rs = [...r].sort((a, b) => a - b);
    if (sameSuit && rs.every((v) => v === rs[0])) { add(c, 'quadrupleChow'); return; }
    if (sameSuit && [1, 2].some((d) => rs.every((v, i) => v === rs[0] + i * d))) { add(c, 'fourPureShiftedChows'); return; }
    const key = chows.map((x, i) => `${s[i]}-${r[i]}`).sort().join(',');
    if (isSuited(pair) && rankOf(pair) === 5) {
      const ps = suitOf(pair);
      if (sameSuit && ps === s[0] && key === [`${ps}-1`, `${ps}-1`, `${ps}-7`, `${ps}-7`].sort().join(',')) {
        add(c, 'pureTerminalChows'); return;
      }
      const others = [0, 1, 2].filter((x) => x !== ps);
      const want = others.flatMap((o) => [`${o}-1`, `${o}-7`]).sort().join(',');
      if (key === want) { add(c, 'threeSuitedTerminalChows'); return; }
    }
  }

  // Mejor combinación de 3 chows
  type Triple = { idx: number[]; fan: FanId };
  let bestTriple: Triple | null = null;
  if (n >= 3) {
    for (const idx of combos(chows, 3)) {
      const ss = idx.map((i) => s[i]);
      const rr = idx.map((i) => r[i]);
      const same = ss.every((v) => v === ss[0]);
      const distinct = new Set(ss).size === 3;
      const sorted = [...rr].sort((a, b) => a - b);
      const cands: FanId[] = [];
      if (same && sorted.join() === '1,4,7') cands.push('pureStraight');
      if (same && sorted[0] === sorted[2]) cands.push('pureTripleChow');
      if (same && [1, 2].some((d) => sorted[1] === sorted[0] + d && sorted[2] === sorted[0] + 2 * d)) cands.push('pureShiftedChows');
      if (distinct && sorted.join() === '1,4,7') cands.push('mixedStraight');
      if (distinct && sorted[0] === sorted[2]) cands.push('mixedTripleChow');
      if (distinct && sorted[1] === sorted[0] + 1 && sorted[2] === sorted[0] + 2) cands.push('mixedShiftedChows');
      for (const fan of cands) {
        if (!bestTriple || FANS[fan].points > FANS[bestTriple.fan].points) bestTriple = { idx, fan };
      }
    }
  }

  const edges: PairEdge[] = [];
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      if (s[a] === s[b] && r[a] === r[b]) edges.push({ a, b, fan: 'pureDoubleChow' });
      if (s[a] !== s[b] && r[a] === r[b]) edges.push({ a, b, fan: 'mixedDoubleChow' });
      if (s[a] === s[b] && Math.abs(r[a] - r[b]) === 3) edges.push({ a, b, fan: 'shortStraight' });
      if (s[a] === s[b] && ((r[a] === 1 && r[b] === 7) || (r[a] === 7 && r[b] === 1))) edges.push({ a, b, fan: 'twoTerminalChows' });
    }
  }
  if (bestTriple) {
    add(c, bestTriple.fan);
    const inTriple = new Set(bestTriple.idx);
    const free = edges.filter((e) => !(inTriple.has(e.a) && inTriple.has(e.b)));
    for (const f of bestPairFans(n, free, [bestTriple.idx])) add(c, f);
  } else {
    for (const f of bestPairFans(n, edges, [])) add(c, f);
  }
}

function suitedPungFans(pungs: ScoredSet[], c: Counter) {
  const s = pungs.map((x) => suitOf(x.tile));
  const r = pungs.map((x) => rankOf(x.tile));
  const n = pungs.length;
  if (n === 4 && s.every((v) => v === s[0])) {
    const sorted = [...r].sort((a, b) => a - b);
    if (sorted.every((v, i) => v === sorted[0] + i)) { add(c, 'fourPureShiftedPungs'); return; }
  }
  let bestTriple: { idx: number[]; fan: FanId } | null = null;
  if (n >= 3) {
    for (const idx of combos(pungs, 3)) {
      const ss = idx.map((i) => s[i]);
      const sorted = idx.map((i) => r[i]).sort((a, b) => a - b);
      const consecutive = sorted[1] === sorted[0] + 1 && sorted[2] === sorted[0] + 2;
      const cands: FanId[] = [];
      if (ss.every((v) => v === ss[0]) && consecutive) cands.push('pureShiftedPungs');
      if (new Set(ss).size === 3 && sorted[0] === sorted[2]) cands.push('triplePung');
      if (new Set(ss).size === 3 && consecutive) cands.push('mixedShiftedPungs');
      for (const fan of cands) {
        if (!bestTriple || FANS[fan].points > FANS[bestTriple.fan].points) bestTriple = { idx, fan };
      }
    }
  }
  const edges: PairEdge[] = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    if (s[a] !== s[b] && r[a] === r[b]) edges.push({ a, b, fan: 'doublePung' });
  }
  if (bestTriple) {
    add(c, bestTriple.fan);
    const inTriple = new Set(bestTriple.idx);
    for (const f of bestPairFans(n, edges.filter((e) => !(inTriple.has(e.a) && inTriple.has(e.b))), [bestTriple.idx])) add(c, f);
  } else {
    for (const f of bestPairFans(n, edges, [])) add(c, f);
  }
}

// ---------- combinaciones por tipo de fichas (toda la mano) ----------

const GREEN_TILES = new Set<Tile>([19, 20, 21, 23, 25, 32]); // bambú 2,3,4,6,8 + dragón verde
const REVERSIBLE = new Set<Tile>([9, 10, 11, 12, 13, 16, 17, 19, 21, 22, 23, 25, 26, 33]);

function tileTypeFans(all: Tile[], c: Counter) {
  const suits = new Set(all.filter(isSuited).map(suitOf));
  const hasHonor = all.some(isHonor);
  const suited = all.filter(isSuited);
  const ranks = suited.map(rankOf);

  if (all.every((t) => GREEN_TILES.has(t))) add(c, 'allGreen');
  if (all.every((t) => REVERSIBLE.has(t))) add(c, 'reversibleTiles');
  if (all.every(isTerminal)) add(c, 'allTerminals');
  if (all.every(isHonor)) add(c, 'allHonors');
  if (all.every(isTerminalOrHonor) && hasHonor && suited.length > 0) add(c, 'allTerminalsHonors');
  if (suits.size === 1 && !hasHonor) add(c, 'fullFlush');
  if (suits.size === 1 && hasHonor) add(c, 'halfFlush');
  if (suits.size === 2) add(c, 'oneVoidedSuit');
  if (!hasHonor) {
    add(c, 'noHonors');
    if (ranks.every((x) => x >= 7)) add(c, 'upperTiles');
    else if (ranks.every((x) => x >= 6)) add(c, 'upperFour');
    if (ranks.every((x) => x >= 4 && x <= 6)) add(c, 'middleTiles');
    if (ranks.every((x) => x <= 3)) add(c, 'lowerTiles');
    else if (ranks.every((x) => x <= 4)) add(c, 'lowerFour');
    if (ranks.every((x) => x >= 2 && x <= 8)) add(c, 'allSimples');
  }
  if (suits.size === 3 && all.some(isWind) && all.some(isDragon)) add(c, 'allTypes');
}

// ---------- evaluación ----------

function applyExclusions(c: Counter): Counter {
  const ids = [...c.keys()].sort((a, b) => FANS[b].points - FANS[a].points);
  const removed = new Set<FanId>();
  for (const id of ids) {
    if (removed.has(id)) continue;
    for (const ex of EXCLUDES[id] ?? []) removed.add(ex);
  }
  const out: Counter = new Map();
  for (const [id, n] of c) if (!removed.has(id)) out.set(id, n);
  return out;
}

function winConditionFans(inp: ScoreInput, c: Counter, concealedHand: boolean) {
  if (inp.selfDrawn) add(c, 'selfDrawn');
  if (inp.lastTileOfWall) add(c, inp.selfDrawn ? 'lastTileDraw' : 'lastTileClaim');
  if (inp.kongReplacement && inp.selfDrawn) add(c, 'outWithReplacement');
  if (inp.robbingKong) add(c, 'robbingKong');
  if (inp.winningTileLastCopy) add(c, 'lastTile');
  if (concealedHand) add(c, inp.selfDrawn ? 'fullyConcealed' : 'concealedHand');
}

function tileHogs(all: Tile[], sets: ScoredSet[], c: Counter) {
  const counts = toCounts(all);
  const kongTiles = new Set(sets.filter((x) => x.kind === 'kong').map((x) => x.tile));
  let n = 0;
  counts.forEach((k, t) => { if (k === 4 && !kongTiles.has(t)) n++; });
  add(c, 'tileHog', n);
}

function scoreStandard(inp: ScoreInput, sets: ScoredSet[], pair: Tile, waitKind: FanId | null): Counter {
  const c: Counter = new Map();
  const all = [...inp.concealed, ...inp.melds.flatMap(meldTiles)];
  const pungs = sets.filter((x) => x.kind !== 'chow');
  const chows = sets.filter((x) => x.kind === 'chow');
  const windP = pungs.filter((x) => isWind(x.tile));
  const dragonP = pungs.filter((x) => isDragon(x.tile));
  const kongs = sets.filter((x) => x.kind === 'kong');
  const concealedKongs = kongs.filter((k) => k.concealed).length;
  const meldedKongs = kongs.length - concealedKongs;
  const concealedPungs = pungs.filter((x) => x.concealed).length;
  const concealedHand = inp.melds.every((m) => m.kind === 'kong' && m.concealed);

  // Vientos y dragones
  if (windP.length === 4) add(c, 'bigFourWinds');
  else if (windP.length === 3 && isWind(pair)) add(c, 'littleFourWinds');
  else if (windP.length === 3) add(c, 'bigThreeWinds');
  if (dragonP.length === 3) add(c, 'bigThreeDragons');
  else if (dragonP.length === 2 && isDragon(pair)) add(c, 'littleThreeDragons');
  else if (dragonP.length === 2) add(c, 'twoDragonPungs');
  else if (dragonP.length === 1) add(c, 'dragonPung');
  const bigWinds = windP.length >= 3;
  for (const p of windP) {
    if (p.tile === inp.seatWind) add(c, 'seatWind');
    if (p.tile === inp.prevalentWind) add(c, 'prevalentWind');
  }
  let terminalPungs = pungs.filter((x) => isTerminal(x.tile)).length;
  if (!bigWinds) terminalPungs += windP.filter((x) => x.tile !== inp.seatWind && x.tile !== inp.prevalentWind).length;
  add(c, 'pungTerminalsHonors', terminalPungs);

  // Nueve puertas (mano cerrada de un palo: 1112345678999 + la ganadora)
  if (inp.melds.length === 0) {
    const counts = toCounts(inp.concealed);
    counts[inp.winningTile]--;
    const su = suitOf(inp.winningTile);
    if (su >= 0) {
      const pattern = [3, 1, 1, 1, 1, 1, 1, 1, 3];
      const only = counts.every((n, t) => n === 0 || suitOf(t) === su);
      if (only && pattern.every((n, i) => counts[su * 9 + i] === n)) add(c, 'nineGates');
    }
  }

  // Kongs
  if (kongs.length === 4) add(c, 'fourKongs');
  else if (kongs.length === 3) add(c, 'threeKongs');
  else if (kongs.length === 2) {
    if (concealedKongs === 2) add(c, 'twoConcealedKongs');
    else if (meldedKongs === 2) add(c, 'twoMeldedKongs');
    else { add(c, 'twoMeldedKongs'); add(c, 'concealedKong'); }
  } else if (kongs.length === 1) add(c, concealedKongs ? 'concealedKong' : 'meldedKong');

  // Pungs ocultos
  if (concealedPungs === 4) add(c, 'fourConcealedPungs');
  else if (concealedPungs === 3) add(c, 'threeConcealedPungs');
  else if (concealedPungs === 2) add(c, 'twoConcealedPungs');

  if (pungs.length === 4) add(c, 'allPungs');
  if (pungs.length === 4 && [...pungs.map((p) => p.tile), pair].every((t) => isSuited(t) && rankOf(t) % 2 === 0)) add(c, 'allEvenPungs');
  if (chows.length === 4 && !isHonor(pair)) add(c, 'allChows');

  suitedPungFans(pungs.filter((p) => isSuited(p.tile)), c);
  chowFans(chows, pair, c);

  // Grupos con terminal/honor o con cinco
  const groupTiles = [...sets.map((x) => (x.kind === 'chow' ? [x.tile, x.tile + 1, x.tile + 2] : [x.tile])), [pair]];
  if (groupTiles.every((g) => g.some(isTerminalOrHonor))) add(c, 'outsideHand');
  if (groupTiles.every((g) => g.some((t) => isSuited(t) && rankOf(t) === 5))) add(c, 'allFives');

  tileTypeFans(all, c);
  tileHogs(all, sets, c);

  const meldedHand = inp.melds.length === 4 && inp.melds.every((m) => !m.concealed) && !inp.selfDrawn && pair === inp.winningTile;
  if (meldedHand) add(c, 'meldedHand');
  winConditionFans(inp, c, concealedHand);
  if (waitKind) add(c, waitKind);
  return c;
}

function finalize(c: Counter, flowers: number, twoConcealedKongsPoints: number): ScoreResult {
  let counter = applyExclusions(c);
  const ptsOf = (id: FanId) => (id === 'twoConcealedKongs' ? twoConcealedKongsPoints : FANS[id].points);
  let points = [...counter].reduce((s, [id, n]) => s + ptsOf(id) * n, 0);
  if (points === 0) { counter = new Map([['chickenHand', 1]]); points = 8; }
  const fans: FanCount[] = [...counter]
    .map(([id, count]) => ({ id, name: FANS[id].name, zh: FANS[id].zh, points: ptsOf(id), count }))
    .sort((a, b) => b.points - a.points);
  if (flowers > 0) fans.push({ id: 'flowers', name: FANS.flowers.name, zh: FANS.flowers.zh, points: 1, count: flowers });
  return { fans, points, flowers, total: points + flowers };
}

function scoreForm(inp: ScoreInput, form: WinForm, waits: Tile[]): ScoreResult[] {
  const flowers = inp.flowers ?? 0;
  const tck = inp.twoConcealedKongsPoints ?? 6;
  const all = [...inp.concealed, ...inp.melds.flatMap(meldTiles)];
  const results: ScoreResult[] = [];
  const onlyWait = waits.length === 1;

  if (form.type === 'thirteenOrphans' || form.type === 'sevenPairs' || form.type === 'honorsAndKnitted') {
    const c: Counter = new Map();
    if (form.type === 'thirteenOrphans') add(c, 'thirteenOrphans');
    if (form.type === 'honorsAndKnitted') add(c, form.greater ? 'greaterHonorsKnitted' : 'lesserHonorsKnitted');
    if (form.type === 'sevenPairs') {
      const pairs = [...form.pairs].sort((a, b) => a - b);
      const shifted = pairs.every((t) => isSuited(t) && suitOf(t) === suitOf(pairs[0])) &&
        pairs.every((t, i) => t === pairs[0] + i);
      add(c, shifted ? 'sevenShiftedPairs' : 'sevenPairs');
      tileTypeFans(all, c);
      tileHogs(all, [], c);
      if (pairs.every(isTerminalOrHonor)) add(c, 'outsideHand');
    }
    winConditionFans(inp, c, true);
    results.push(finalize(c, flowers, tck));
    return results;
  }

  // Formas con grupos: estándar y escalera knitted
  const declared: ScoredSet[] = inp.melds.map((m) => ({ ...m, declared: true }));
  const handSets: ScoredSet[] = form.sets.slice(inp.melds.length).map((m) => ({ ...m, declared: false }));
  const w = inp.winningTile;

  // Opciones: en qué grupo (o en la pareja) entra la ficha ganadora
  const options: { setIdx: number | 'pair' | 'knitted' }[] = [];
  if (form.pair === w) options.push({ setIdx: 'pair' });
  handSets.forEach((s, i) => {
    const has = s.kind === 'chow' ? w >= s.tile && w <= s.tile + 2 : s.tile === w;
    if (has) options.push({ setIdx: i });
  });
  if (form.type === 'knittedStraight') options.push({ setIdx: 'knitted' });
  if (options.length === 0) options.push({ setIdx: 'knitted' });

  for (const opt of options) {
    const sets = handSets.map((s, i) => {
      // Un pung completado con un descarte cuenta como expuesto.
      if (i === opt.setIdx && !inp.selfDrawn && s.kind !== 'chow') return { ...s, concealed: false };
      return s;
    });
    let waitKind: FanId | null = null;
    if (onlyWait) {
      if (opt.setIdx === 'pair') waitKind = 'singleWait';
      else if (typeof opt.setIdx === 'number') {
        const s = handSets[opt.setIdx];
        if (s.kind === 'chow') {
          if (w === s.tile + 1) waitKind = 'closedWait';
          else if ((w === s.tile + 2 && rankOf(s.tile) === 1) || (w === s.tile && rankOf(s.tile) === 7)) waitKind = 'edgeWait';
        }
      }
    }
    if (form.type === 'knittedStraight') {
      const c: Counter = new Map();
      add(c, 'knittedStraight');
      const allSets = [...declared, ...sets];
      const pungs = allSets.filter((x) => x.kind !== 'chow');
      for (const p of pungs) {
        if (isDragon(p.tile)) add(c, 'dragonPung');
        else if (isWind(p.tile)) {
          if (p.tile === inp.seatWind) add(c, 'seatWind');
          if (p.tile === inp.prevalentWind) add(c, 'prevalentWind');
          if (p.tile !== inp.seatWind && p.tile !== inp.prevalentWind) add(c, 'pungTerminalsHonors');
        } else if (isTerminal(p.tile)) add(c, 'pungTerminalsHonors');
        if (p.kind === 'kong') add(c, p.concealed ? 'concealedKong' : 'meldedKong');
      }
      if (allSets.length === 1 && allSets[0].kind === 'chow' && !isHonor(form.pair)) add(c, 'allChows');
      tileTypeFans(all, c);
      tileHogs(all, allSets, c);
      winConditionFans(inp, c, inp.melds.every((m) => m.kind === 'kong' && m.concealed));
      if (waitKind) add(c, waitKind);
      results.push(finalize(c, flowers, tck));
    } else {
      results.push(finalize(scoreStandard(inp, [...declared, ...sets], form.pair, waitKind), flowers, tck));
    }
  }
  return results;
}

/** Puntúa una mano ganadora. Devuelve null si la forma no es ganadora. */
export function scoreHand(inp: ScoreInput): ScoreResult | null {
  const forms = winForms(inp.concealed, inp.melds);
  if (forms.length === 0) return null;
  const without = [...inp.concealed];
  without.splice(without.indexOf(inp.winningTile), 1);
  const waits = waitingTiles(without, inp.melds);
  let best: ScoreResult | null = null;
  for (const f of forms) {
    for (const r of scoreForm(inp, f, waits)) {
      if (!best || r.points > best.points) best = r;
    }
  }
  return best;
}

/** Puntos que cada jugador gana o pierde en una mano (índice = asiento). */
export function settlement(winner: number, discarder: number | null, total: number): number[] {
  const deltas = [0, 0, 0, 0];
  for (let p = 0; p < 4; p++) {
    if (p === winner) continue;
    const pay = discarder === null ? 8 + total : p === discarder ? 8 + total : 8;
    deltas[p] -= pay;
    deltas[winner] += pay;
  }
  return deltas;
}

