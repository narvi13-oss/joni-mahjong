'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { isSuited, parseTiles, type Tile } from '@/engine';
import TileView from '@/ui/TileView';

type Kind = 'chow' | 'pung' | 'kong' | 'pareja' | 'nada';
const LABEL: Record<Kind, string> = { chow: 'Chow', pung: 'Pung', kong: 'Kong', pareja: 'Pareja', nada: 'Nada' };
const EXPLAIN: Record<Kind, string> = {
  chow: 'Chow: 3 seguidas del mismo palo. Solo con números, nunca con vientos ni dragones.',
  pung: 'Pung: 3 fichas iguales.',
  kong: 'Kong: 4 fichas iguales. Cuenta como un grupo y obliga a robar una ficha más.',
  pareja: 'Pareja: 2 iguales. Toda mano normal necesita exactamente una.',
  nada: 'No forman combinación: ni son iguales ni son seguidas del mismo palo.',
};

const EXAMPLES: { label: string; tiles: string; text: string }[] = [
  { label: 'Chow', tiles: '345p', text: '3 seguidas del mismo palo. Solo el jugador que va después de quien descarta puede cogerla para un chow.' },
  { label: 'Pung', tiles: 'RRR', text: '3 iguales. Cualquiera puede coger un descarte para hacer pung.' },
  { label: 'Kong', tiles: '7777s', text: '4 iguales. Se roba una ficha de reposición del final del muro.' },
  { label: 'Pareja', tiles: 'EE', text: 'Los "ojos" de la mano.' },
];

function randomGroup(): { tiles: Tile[]; kind: Kind } {
  const r = Math.random();
  const suit = Math.floor(Math.random() * 3);
  if (r < 0.3) {
    const start = suit * 9 + Math.floor(Math.random() * 7);
    return { tiles: [start, start + 1, start + 2], kind: 'chow' };
  }
  const t = Math.floor(Math.random() * 34);
  if (r < 0.5) return { tiles: [t, t, t], kind: 'pung' };
  if (r < 0.6) return { tiles: [t, t, t, t], kind: 'kong' };
  if (r < 0.75) return { tiles: [t, t], kind: 'pareja' };
  // trampas: honores seguidos, palos mezclados o hueco
  const traps: Tile[][] = [
    [27, 28, 29],
    isSuited(t) && t % 9 <= 6 ? [t, ((Math.floor(t / 9) + 1) % 3) * 9 + (t % 9) + 1, t + 2] : [31, 32, 33],
    isSuited(t) && t % 9 <= 5 ? [t, t + 1, t + 3] : [0, 1, 3],
  ];
  return { tiles: traps[Math.floor(Math.random() * traps.length)], kind: 'nada' };
}

export default function CombinacionesPage() {
  const [q, setQ] = useState<{ tiles: Tile[]; kind: Kind } | null>(null);
  const [answer, setAnswer] = useState<Kind | null>(null);
  const [score, setScore] = useState({ ok: 0, total: 0 });
  useEffect(() => setQ(randomGroup()), []);

  const choose = (k: Kind) => {
    if (answer || !q) return;
    setAnswer(k);
    setScore((s) => ({ ok: s.ok + (k === q.kind ? 1 : 0), total: s.total + 1 }));
  };

  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/aprender" className="back">← Aprender</Link>
        <h1>Combinaciones</h1>
      </header>
      <p className="page__note">Una mano ganadora son <strong>4 combinaciones + 1 pareja</strong>:</p>

      {EXAMPLES.map((e) => (
        <section key={e.label} className="panel">
          <h2>{e.label}</h2>
          <div className="hand">{parseTiles(e.tiles).map((t, i) => <TileView key={i} tile={t} size="md" />)}</div>
          <p className="muted">{e.text}</p>
        </section>
      ))}

      <section className="panel">
        <h2>Ejemplo de mano ganadora</h2>
        <div className="hand">{parseTiles('123m 456p 789s RRR EE').map((t, i) => <TileView key={i} tile={t} size="sm" />)}</div>
        <p className="muted">Tres chows (uno de cada palo: 123, 456 y 789 forman la "escalera mixta", 8 puntos), un pung de dragón rojo (2 puntos) y la pareja de Este.</p>
      </section>

      <section className="panel">
        <h2>Practica: ¿qué es?</h2>
        {q && (
          <>
            <div className="quiz__tile hand">{q.tiles.map((t, i) => <TileView key={i} tile={t} size="md" />)}</div>
            <div className="quiz__options">
              {(Object.keys(LABEL) as Kind[]).map((k) => (
                <button key={k} className={`btn ${answer === null ? 'btn--ghost' : k === q.kind ? 'btn--right' : k === answer ? 'btn--wrong' : 'btn--ghost'}`} onClick={() => choose(k)}>
                  {LABEL[k]}
                </button>
              ))}
            </div>
            {answer && <p>{answer === q.kind ? '¡Correcto! ' : 'No. '}{EXPLAIN[q.kind]}</p>}
            <div className="row">
              <span className="muted">Aciertos: {score.ok} de {score.total}</span>
              <button className="btn" onClick={() => { setQ(randomGroup()); setAnswer(null); }}>Otra</button>
            </div>
          </>
        )}
      </section>

      <Link href="/aprender/partida" className="btn btn--big">Siguiente: partida guiada →</Link>
    </main>
  );
}
