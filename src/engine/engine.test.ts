import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RED, EAST, GREEN, isFlower, parseTiles, formatTiles, tileName, tileChar, tileOf, toCounts,
} from './tiles.ts';
import { dealHand, fullTileSet } from './wall.ts';
import { winForms, isWinningShape, waitingTiles, type Meld } from './win.ts';

const T = parseTiles;

test('notación corta: ida y vuelta', () => {
  const text = '123m 456p 789s EEE RR';
  assert.equal(formatTiles(T(text)), '123m 456p 789s EEERR');
  assert.equal(tileName(tileOf(2, 3)), '3 de Bambú');
  assert.equal(tileChar(RED), '中');
  assert.equal(tileChar(tileOf(0, 3)), '三萬');
});

test('juego completo: 144 fichas, 4 copias de cada ficha de juego', () => {
  const all = fullTileSet();
  assert.equal(all.length, 144);
  assert.equal(all.filter(isFlower).length, 8);
  assert.ok(toCounts(all.filter((t) => !isFlower(t))).every((c) => c === 4));
});

test('reparto: 14 a la banca, 13 al resto, sin flores en mano', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const d = dealHand(seed);
    assert.deepEqual(d.hands.map((h) => h.length), [14, 13, 13, 13]);
    assert.ok(d.hands.flat().every((t) => !isFlower(t)));
    const total = d.hands.flat().length + d.flowers.flat().length + d.wall.remaining;
    assert.equal(total, 144);
  }
});

test('reparto: misma semilla, mismo resultado; otra semilla, otro', () => {
  assert.deepEqual(dealHand(42).hands, dealHand(42).hands);
  assert.notDeepEqual(dealHand(42).hands, dealHand(43).hands);
});

test('mano estándar ganadora y no ganadora', () => {
  assert.ok(isWinningShape(T('123m 456p 789s EEE RR')));
  assert.ok(!isWinningShape(T('123m 456p 789s EEE RG')));
  assert.ok(!isWinningShape(T('123m 456p 789s EEE R')), '13 fichas no es mano completa');
});

test('mano con grupos expuestos', () => {
  const melds: Meld[] = [{ kind: 'chow', tile: tileOf(0, 1), concealed: false }];
  assert.ok(isWinningShape(T('456p 789s EEE RR'), melds));
  const kong: Meld[] = [{ kind: 'kong', tile: GREEN, concealed: true }];
  assert.ok(isWinningShape(T('123m 456p 789s RR'), kong));
});

test('varias descomposiciones: 111222333m', () => {
  const forms = winForms(T('111222333m 456p EE')).filter((f) => f.type === 'standard');
  assert.ok(forms.length >= 2, 'tres pungs o tres chows');
});

test('siete parejas, también con cuatro iguales', () => {
  assert.ok(winForms(T('11m 22m 33p 44p 55s EE RR')).some((f) => f.type === 'sevenPairs'));
  assert.ok(winForms(T('1111m 33p 44p 55s EE RR')).some((f) => f.type === 'sevenPairs'));
});

test('trece huérfanos', () => {
  const forms = winForms(T('19m 19p 19s ESWNRGH E'));
  assert.deepEqual(forms.map((f) => f.type), ['thirteenOrphans']);
  assert.ok(!isWinningShape(T('19m 19p 19s ESWNRG EE')), 'falta el blanco');
});

test('escalera knitted + grupo + pareja', () => {
  const forms = winForms(T('147m 258p 369s 456s EE'));
  assert.ok(forms.some((f) => f.type === 'knittedStraight'));
});

test('honores y knitted sueltos (menor y mayor)', () => {
  const lesser = winForms(T('147m 258p 369s ESWNR'));
  assert.deepEqual(lesser, [{ type: 'honorsAndKnitted', greater: false }]);
  const greater = winForms(T('147m 258p 3s ESWNRGH'));
  assert.deepEqual(greater, [{ type: 'honorsAndKnitted', greater: true }]);
});

test('esperas', () => {
  assert.deepEqual(waitingTiles(T('123m 456p 789s EEE R')), [RED]);
  assert.deepEqual(waitingTiles(T('2345m 456p 789s EEE')), [tileOf(0, 2), tileOf(0, 5)]);
  const nineGates = waitingTiles(T('1112345678999m'));
  assert.deepEqual(nineGates, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((r) => tileOf(0, r)));
});

test('espera única que ya tienes 4 veces no cuenta', () => {
  // Tiene E E E en pung y una E sola: la quinta E no existe.
  const waits = waitingTiles(T('123m 456p 789s EEE E'));
  assert.ok(!waits.includes(EAST));
});
