import { FLOWERS, NUM_PLAYING_TYPES, isFlower, type Tile } from './tiles.ts';

/** Generador pseudoaleatorio con semilla (mulberry32): misma semilla, mismo reparto. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Las 144 fichas: 4 copias de cada ficha de juego + 8 flores/estaciones. */
export function fullTileSet(withFlowers = true): Tile[] {
  const tiles: Tile[] = [];
  for (let t = 0; t < NUM_PLAYING_TYPES; t++) for (let i = 0; i < 4; i++) tiles.push(t);
  if (withFlowers) tiles.push(...FLOWERS);
  return tiles;
}

/** Baraja Fisher–Yates (no modifica el original). */
export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * El muro: se roba por delante y las reposiciones (flores y kongs) salen por detrás.
 */
export class Wall {
  private tiles: Tile[];
  constructor(tiles: Tile[]) {
    this.tiles = tiles;
  }
  get remaining(): number {
    return this.tiles.length;
  }
  get isEmpty(): boolean {
    return this.tiles.length === 0;
  }
  /** Robo normal (por delante). */
  draw(): Tile {
    const t = this.tiles.shift();
    if (t === undefined) throw new Error('El muro está vacío');
    return t;
  }
  /** Reposición tras flor o kong (por detrás). */
  drawReplacement(): Tile {
    const t = this.tiles.pop();
    if (t === undefined) throw new Error('El muro está vacío');
    return t;
  }
  /** Copia del contenido (para guardar la partida en el servidor). */
  snapshot(): Tile[] {
    return [...this.tiles];
  }
}

export interface Deal {
  /** Mano oculta de cada asiento: 0 = Este (banca, 14 fichas), 1 = Sur, 2 = Oeste, 3 = Norte. */
  hands: Tile[][];
  /** Flores expuestas por cada asiento. */
  flowers: Tile[][];
  wall: Wall;
}

/**
 * Reparte una mano completa con la semilla dada.
 * Orden real: 3 vueltas de 4 fichas, luego 1 a cada uno y 1 extra a la banca.
 * Después cada jugador, empezando por la banca, expone sus flores y repone
 * desde el final del muro hasta no tener ninguna.
 */
export function dealHand(seed: number, options: { withFlowers?: boolean } = {}): Deal {
  const rng = createRng(seed);
  const wall = new Wall(shuffle(fullTileSet(options.withFlowers ?? true), rng));
  const hands: Tile[][] = [[], [], [], []];
  const flowers: Tile[][] = [[], [], [], []];

  for (let round = 0; round < 3; round++) {
    for (let seat = 0; seat < 4; seat++) {
      for (let i = 0; i < 4; i++) hands[seat].push(wall.draw());
    }
  }
  for (let seat = 0; seat < 4; seat++) hands[seat].push(wall.draw());
  hands[0].push(wall.draw());

  let changed = true;
  while (changed) {
    changed = false;
    for (let seat = 0; seat < 4; seat++) {
      let idx: number;
      while ((idx = hands[seat].findIndex(isFlower)) >= 0) {
        flowers[seat].push(hands[seat][idx]);
        hands[seat].splice(idx, 1, wall.drawReplacement());
        changed = true;
      }
    }
  }

  for (const h of hands) h.sort((a, b) => a - b);
  return { hands, flowers, wall };
}
