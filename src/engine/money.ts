/**
 * Dinero ficticio del modo Online.
 * - "points": cada uno entra con `stake` €, el punto vale stake / 100 y nadie pierde más de lo que puso.
 *   Si alguien topa, lo que no pudo pagar se descuenta a los ganadores en proporción.
 * - "pot": todos ponen `stake` y quien acaba con más puntos se lleva el bote (empate: se reparte).
 */

export type MoneyMode = 'points' | 'pot';

export const pointValueFor = (stake: number) => Math.round((stake / 100) * 10000) / 10000;

const cents = (n: number) => Math.round(n * 100) / 100;

/** Euros que gana (+) o pierde (−) cada asiento al terminar. */
export function settleMoney(scores: number[], stake: number, mode: MoneyMode): number[] {
  if (stake <= 0) return scores.map(() => 0);
  if (mode === 'pot') {
    const best = Math.max(...scores);
    const winners = scores.map((s, i) => (s === best ? i : -1)).filter((i) => i >= 0);
    const pot = stake * scores.length;
    return scores.map((_, i) => cents((winners.includes(i) ? pot / winners.length : 0) - stake));
  }
  const pv = pointValueFor(stake);
  const raw = scores.map((s) => s * pv);
  const losses = raw.map((r) => (r < 0 ? Math.min(-r, stake) : 0));
  const totalLoss = losses.reduce((a, b) => a + b, 0);
  const totalWin = raw.reduce((a, r) => a + (r > 0 ? r : 0), 0);
  const factor = totalWin > 0 ? Math.min(1, totalLoss / totalWin) : 0;
  const out = raw.map((r, i) => (r > 0 ? cents(r * factor) : -cents(losses[i])));
  // Ajuste de céntimos para que la suma sea exactamente 0
  const diff = cents(out.reduce((a, b) => a + b, 0));
  if (diff !== 0) {
    const top = out.indexOf(Math.max(...out));
    out[top] = cents(out[top] - diff);
  }
  return out;
}
