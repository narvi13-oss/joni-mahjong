/**
 * Fichas del Mahjong MCR (144).
 *
 * Cada tipo de ficha es un número:
 *   0–8   Caracteres 1–9 (萬)
 *   9–17  Círculos 1–9 (筒)
 *   18–26 Bambúes 1–9 (條)
 *   27–30 Vientos: Este, Sur, Oeste, Norte
 *   31–33 Dragones: Rojo (中), Verde (發), Blanco (白)
 *   34–37 Flores (1 copia de cada)
 *   38–41 Estaciones (1 copia de cada)
 *
 * Las fichas de juego (0–33) tienen 4 copias. Flores y estaciones, 1.
 */

export type Tile = number;

export const SUITS = ['caracteres', 'circulos', 'bambues'] as const;
export type Suit = (typeof SUITS)[number];

export const NUM_PLAYING_TYPES = 34;
export const EAST = 27;
export const SOUTH = 28;
export const WEST = 29;
export const NORTH = 30;
export const RED = 31;
export const GREEN = 32;
export const WHITE = 33;
export const WINDS: readonly Tile[] = [EAST, SOUTH, WEST, NORTH];
export const DRAGONS: readonly Tile[] = [RED, GREEN, WHITE];
export const HONORS: readonly Tile[] = [...WINDS, ...DRAGONS];
export const FLOWERS: readonly Tile[] = [34, 35, 36, 37, 38, 39, 40, 41];

/** Los 13 tipos de terminales y honores (los de Trece huérfanos). */
export const ORPHANS: readonly Tile[] = [0, 8, 9, 17, 18, 26, ...HONORS];

export const isSuited = (t: Tile): boolean => t >= 0 && t < 27;
export const isHonor = (t: Tile): boolean => t >= 27 && t < 34;
export const isWind = (t: Tile): boolean => t >= 27 && t < 31;
export const isDragon = (t: Tile): boolean => t >= 31 && t < 34;
export const isFlower = (t: Tile): boolean => t >= 34 && t < 42;
export const isPlaying = (t: Tile): boolean => t >= 0 && t < 34;

/** Palo de una ficha numerada (0, 1 o 2), o -1 si no es numerada. */
export const suitOf = (t: Tile): number => (isSuited(t) ? Math.floor(t / 9) : -1);
/** Número de 1 a 9 de una ficha numerada, o 0 si no es numerada. */
export const rankOf = (t: Tile): number => (isSuited(t) ? (t % 9) + 1 : 0);
export const tileOf = (suit: number, rank: number): Tile => suit * 9 + (rank - 1);
export const isTerminal = (t: Tile): boolean => isSuited(t) && (rankOf(t) === 1 || rankOf(t) === 9);
export const isTerminalOrHonor = (t: Tile): boolean => isTerminal(t) || isHonor(t);

const SUIT_NAMES = ['Caracteres', 'Círculos', 'Bambú'];
const HONOR_NAMES = ['Este', 'Sur', 'Oeste', 'Norte', 'Dragón rojo', 'Dragón verde', 'Dragón blanco'];
const FLOWER_NAMES = [
  'Ciruelo', 'Orquídea', 'Crisantemo', 'Bambú (flor)',
  'Primavera', 'Verano', 'Otoño', 'Invierno',
];
const HONOR_CHARS = ['東', '南', '西', '北', '中', '發', '白'];
const SUIT_CHARS = ['萬', '筒', '條'];
const NUM_CHARS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** Nombre en español, p. ej. "3 de Bambú" o "Dragón rojo". */
export function tileName(t: Tile): string {
  if (isSuited(t)) return `${rankOf(t)} de ${SUIT_NAMES[suitOf(t)]}`;
  if (isHonor(t)) return HONOR_NAMES[t - 27];
  if (isFlower(t)) return FLOWER_NAMES[t - 34];
  throw new Error(`Ficha no válida: ${t}`);
}

/** Texto chino de la ficha, p. ej. "三萬" o "中". */
export function tileChar(t: Tile): string {
  if (isSuited(t)) return NUM_CHARS[rankOf(t) - 1] + SUIT_CHARS[suitOf(t)];
  if (isHonor(t)) return HONOR_CHARS[t - 27];
  if (isFlower(t)) return '花';
  throw new Error(`Ficha no válida: ${t}`);
}

/**
 * Notación corta para tests y depuración:
 *   "123m 456p 789s EE RR" → m = caracteres, p = círculos, s = bambú.
 *   Honores: E S W N (vientos), R G H (dragones rojo, verde, blanco).
 */
export function parseTiles(text: string): Tile[] {
  const out: Tile[] = [];
  const honorMap: Record<string, Tile> = { E: EAST, S: SOUTH, W: WEST, N: NORTH, R: RED, G: GREEN, H: WHITE };
  for (const group of text.trim().split(/\s+/)) {
    if (!group) continue;
    const suitChar = group[group.length - 1];
    const suitIdx = 'mps'.indexOf(suitChar);
    if (suitIdx >= 0) {
      for (const ch of group.slice(0, -1)) {
        const r = Number(ch);
        if (!(r >= 1 && r <= 9)) throw new Error(`Número no válido en "${group}"`);
        out.push(tileOf(suitIdx, r));
      }
    } else {
      for (const ch of group) {
        const t = honorMap[ch];
        if (t === undefined) throw new Error(`Honor no válido "${ch}" en "${group}"`);
        out.push(t);
      }
    }
  }
  return out;
}

/** Inverso de parseTiles (sin flores). */
export function formatTiles(tiles: readonly Tile[]): string {
  const sorted = [...tiles].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let s = 0; s < 3; s++) {
    const ranks = sorted.filter((t) => suitOf(t) === s).map(rankOf);
    if (ranks.length) parts.push(ranks.join('') + 'mps'[s]);
  }
  const honors = sorted.filter(isHonor).map((t) => 'ESWNRGH'[t - 27]).join('');
  if (honors) parts.push(honors);
  return parts.join(' ');
}

/** Cuenta cuántas copias hay de cada tipo de ficha de juego (array de 34). */
export function toCounts(tiles: readonly Tile[]): number[] {
  const counts = new Array<number>(NUM_PLAYING_TYPES).fill(0);
  for (const t of tiles) {
    if (!isPlaying(t)) throw new Error(`Las flores no van en la mano: ${t}`);
    counts[t]++;
  }
  return counts;
}

export function fromCounts(counts: readonly number[]): Tile[] {
  const out: Tile[] = [];
  counts.forEach((n, t) => {
    for (let i = 0; i < n; i++) out.push(t);
  });
  return out;
}
