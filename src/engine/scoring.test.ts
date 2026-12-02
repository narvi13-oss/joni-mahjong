import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EAST, SOUTH, parseTiles, tileOf } from './tiles.ts';
import { scoreHand, settlement, type ScoreInput } from './scoring.ts';
import type { Meld } from './win.ts';

const T = parseTiles;
const ids = (r: ReturnType<typeof scoreHand>) => r!.fans.map((f) => f.id);
const base = { seatWind: EAST, prevalentWind: EAST, selfDrawn: false } as const;

function score(concealed: string, winning: string, extra: Partial<ScoreInput> = {}, melds: Meld[] = []) {
  return scoreHand({ ...base, concealed: T(concealed), winningTile: T(winning)[0], melds, ...extra });
}

test('mano pollo: nada más que la salida vale 8', () => {
  const melds: Meld[] = [
    { kind: 'chow', tile: tileOf(0, 2), concealed: false },
    { kind: 'chow', tile: tileOf(1, 5), concealed: false },
    { kind: 'pung', tile: tileOf(2, 8), concealed: false },
  ];
  const r = score('345s WW', '3s', {}, melds);
  assert.deepEqual(ids(r), ['chickenHand']);
  assert.equal(r!.points, 8);
});

test('tres dragones grandes con pungs ocultos y espera única', () => {
  const r = score('RRR GGG HHH 123m 55p', '5p');
  assert.deepEqual(new Set(ids(r)), new Set(['bigThreeDragons', 'threeConcealedPungs', 'concealedHand', 'singleWait', 'oneVoidedSuit']));
  assert.equal(r!.points, 108);
  assert.ok(!ids(r).includes('dragonPung'));
});

test('siete parejas seguidas por autorobo', () => {
  const r = score('11223344556677m', '7m', { selfDrawn: true });
  assert.deepEqual(new Set(ids(r)), new Set(['sevenShiftedPairs', 'selfDrawn']));
  assert.equal(r!.points, 89);
});

test('siete parejas con cinco tipos', () => {
  const r = score('1122m 5577p 99s EE RR', 'R');
  assert.deepEqual(new Set(ids(r)), new Set(['sevenPairs', 'allTypes']));
  assert.equal(r!.points, 30);
});

test('trece huérfanos', () => {
  const r = score('19m 19p 19s ESWNRGH 9s', '9s');
  assert.deepEqual(ids(r), ['thirteenOrphans']);
  assert.equal(r!.points, 88);
});

test('escalera pura cerrada con espera única', () => {
  const r = score('123456789m 234p 55s', '5s');
  assert.deepEqual(new Set(ids(r)), new Set(['pureStraight', 'allChows', 'concealedHand', 'singleWait']));
  assert.equal(r!.points, 21);
});

test('cuatro vientos grandes no suma vientos sueltos', () => {
  const r = score('EEE SSS WWW NNN 22m', '2m', { selfDrawn: true });
  const f = ids(r);
  assert.ok(f.includes('bigFourWinds'));
  assert.ok(f.includes('fourConcealedPungs'));
  assert.ok(!f.includes('seatWind') && !f.includes('allPungs') && !f.includes('pungTerminalsHonors'));
});

test('tres chows mixtos + chow doble puro (account-once)', () => {
  const r = score('112233m 123p 123s 55p', '5p');
  const f = ids(r);
  assert.ok(f.includes('mixedTripleChow'));
  assert.ok(f.includes('pureDoubleChow'));
  assert.ok(!f.includes('mixedDoubleChow'));
});

test('un palo: no cuenta "sin honores"', () => {
  const r = score('123m 456m 789m 222m 99m', '9m');
  const f = ids(r);
  assert.ok(f.includes('fullFlush') && f.includes('pureStraight'));
  assert.ok(!f.includes('noHonors'));
});

test('pung completado con descarte no es oculto', () => {
  // 555p se completa con el descarte: solo 2 pungs ocultos (111m, 999s) — no 3
  const r = score('111m 999s 555p 234s RR', '5p');
  const f = ids(r);
  assert.ok(f.includes('twoConcealedPungs'));
  assert.ok(!f.includes('threeConcealedPungs'));
});

test('flores suman al total pero no al mínimo', () => {
  const melds: Meld[] = [
    { kind: 'chow', tile: tileOf(0, 2), concealed: false },
    { kind: 'chow', tile: tileOf(1, 5), concealed: false },
    { kind: 'pung', tile: tileOf(2, 8), concealed: false },
  ];
  const r = score('345s WW', '3s', { flowers: 3 }, melds);
  assert.equal(r!.points, 8);
  assert.equal(r!.total, 11);
});

test('viento de asiento y de ronda', () => {
  const r = score('SSS 123m 456p 789s 55m', '5m', { seatWind: SOUTH, prevalentWind: SOUTH });
  const f = ids(r);
  assert.ok(f.includes('seatWind') && f.includes('prevalentWind'));
  assert.ok(f.includes('mixedStraight'));
});

test('pagos: descarte y autorobo', () => {
  assert.deepEqual(settlement(0, 2, 10), [34, -8, -18, -8]);
  assert.deepEqual(settlement(1, null, 10), [-18, 54, -18, -18]);
});

test('mano no ganadora devuelve null', () => {
  assert.equal(score('123m 456p 789s EEE RG', 'G'), null);
});
