import Link from 'next/link';
import { FANS, type FanId } from '@/engine';

const COMMON: { id: FanId; tip: string }[] = [
  { id: 'chickenHand', tip: 'Si tu mano no tiene ninguna otra combinación, vale 8 justos.' },
  { id: 'mixedStraight', tip: '123, 456 y 789, cada uno en un palo distinto.' },
  { id: 'allPungs', tip: 'Cuatro pungs o kongs y la pareja.' },
  { id: 'halfFlush', tip: 'Todo de un palo más vientos o dragones.' },
  { id: 'allTypes', tip: 'Tener los tres palos, algún viento y algún dragón.' },
  { id: 'mixedTripleChow', tip: 'El mismo chow en los tres palos (por ejemplo 345 en cada uno).' },
  { id: 'mixedShiftedChows', tip: 'Tres chows que avanzan de uno en uno, cada uno en un palo.' },
  { id: 'meldedHand', tip: 'Todo expuesto y ganas con descarte esperando la pareja.' },
  { id: 'pureStraight', tip: '123, 456 y 789 del mismo palo.' },
  { id: 'fullFlush', tip: 'Todo del mismo palo, sin honores.' },
  { id: 'sevenPairs', tip: 'Siete parejas, sin exponer nada.' },
];

export default function PuntosPage() {
  const all = (Object.keys(FANS) as FanId[]).filter((id) => id !== 'flowers').sort((a, b) => FANS[b].points - FANS[a].points);
  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/aprender" className="back">← Aprender</Link>
        <h1>Puntuación</h1>
      </header>

      <section className="panel">
        <h2>Lo esencial</h2>
        <ul className="steps">
          <li>Para cantar Mahjong la mano debe valer <strong>8 puntos o más</strong> (las flores no cuentan para llegar).</li>
          <li>Se suman las combinaciones que tenga la mano; la app las calcula sola y te enseña el desglose.</li>
          <li>Si ganas con un descarte: quien lo tiró paga <strong>8 + tus puntos</strong> y los otros dos, 8 cada uno.</li>
          <li>Si ganas robando del muro: cada uno de los tres paga <strong>8 + tus puntos</strong>.</li>
        </ul>
      </section>

      <section className="panel">
        <h2>Las que más vas a usar</h2>
        <table className="fans">
          <tbody>
            {COMMON.map(({ id, tip }) => (
              <tr key={id}>
                <td><strong>{FANS[id].name}</strong><br /><small className="muted">{tip}</small></td>
                <td className="zh">{FANS[id].zh}</td>
                <td className="num">{FANS[id].points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel">
        <h2>Las 81 combinaciones</h2>
        <table className="fans">
          <tbody>
            {all.map((id) => (
              <tr key={id}>
                <td>{FANS[id].name}</td>
                <td className="zh">{FANS[id].zh}</td>
                <td className="num">{FANS[id].points}</td>
              </tr>
            ))}
            <tr><td>{FANS.flowers.name} (cada una)</td><td className="zh">{FANS.flowers.zh}</td><td className="num">1</td></tr>
          </tbody>
        </table>
      </section>

      <Link href="/aprender/partida" className="btn btn--big">Practicar en una partida guiada →</Link>
    </main>
  );
}
