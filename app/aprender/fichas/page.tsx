'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { FLOWERS, tileName, type Tile } from '@/engine';
import TileView from '@/ui/TileView';

const GROUPS: { title: string; text: string; tiles: Tile[] }[] = [
  { title: 'Caracteres (萬)', text: 'Del 1 al 9. Arriba el número en chino, abajo el carácter 萬 en rojo.', tiles: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  { title: 'Círculos (筒)', text: 'Del 1 al 9, en azul.', tiles: [9, 10, 11, 12, 13, 14, 15, 16, 17] },
  { title: 'Bambú (條)', text: 'Del 1 al 9, en verde.', tiles: [18, 19, 20, 21, 22, 23, 24, 25, 26] },
  { title: 'Vientos', text: 'Este 東, Sur 南, Oeste 西 y Norte 北. Tu viento de asiento y el de la ronda dan puntos.', tiles: [27, 28, 29, 30] },
  { title: 'Dragones', text: 'Rojo 中, verde 發 y blanco (el marco vacío). Un pung de dragón vale 2 puntos.', tiles: [31, 32, 33] },
  { title: 'Flores', text: 'No forman combinaciones: se ponen a la vista, se roba otra ficha y suman 1 punto cada una (pero no cuentan para llegar a 8).', tiles: [FLOWERS[0]] },
];

const NUM = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

function randomQuestion(): { tile: Tile; options: Tile[] } {
  const tile = Math.floor(Math.random() * 34);
  const opts = new Set<Tile>([tile]);
  while (opts.size < 4) {
    // distractores parecidos: mismo número en otro palo o vecino del mismo palo
    const r = Math.random();
    let d: Tile;
    if (tile < 27 && r < 0.5) d = ((Math.floor(tile / 9) + 1 + Math.floor(Math.random() * 2)) % 3) * 9 + (tile % 9);
    else if (tile < 27) d = Math.floor(tile / 9) * 9 + Math.floor(Math.random() * 9);
    else d = 27 + Math.floor(Math.random() * 7);
    opts.add(d);
  }
  return { tile, options: [...opts].sort(() => Math.random() - 0.5) };
}

export default function FichasPage() {
  const [q, setQ] = useState<{ tile: Tile; options: Tile[] } | null>(null);
  const [answer, setAnswer] = useState<Tile | null>(null);
  const [score, setScore] = useState({ ok: 0, total: 0 });

  useEffect(() => setQ(randomQuestion()), []);

  const choose = (t: Tile) => {
    if (answer !== null || !q) return;
    setAnswer(t);
    setScore((s) => ({ ok: s.ok + (t === q.tile ? 1 : 0), total: s.total + 1 }));
  };

  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/aprender" className="back">← Aprender</Link>
        <h1>Las fichas</h1>
      </header>

      <p className="page__note">
        Hay 144 fichas: 4 copias de cada una de las 34 fichas de juego, más 8 flores. Los números chinos del 1 al 9 son:
        一 二 三 四 五 六 七 八 九 ({NUM.join(', ')}).
      </p>

      {GROUPS.map((g) => (
        <section key={g.title} className="panel">
          <h2>{g.title}</h2>
          <div className="hand">{g.tiles.map((t) => <TileView key={t} tile={t} size="md" />)}</div>
          <p className="muted">{g.text}</p>
        </section>
      ))}

      <section className="panel">
        <h2>Practica: ¿qué ficha es?</h2>
        {q && (
          <>
            <div className="quiz__tile"><TileView tile={q.tile} size="lg" /></div>
            <div className="quiz__options">
              {q.options.map((t) => (
                <button key={t} className={`btn ${answer === null ? 'btn--ghost' : t === q.tile ? 'btn--right' : t === answer ? 'btn--wrong' : 'btn--ghost'}`} onClick={() => choose(t)}>
                  {tileName(t)}
                </button>
              ))}
            </div>
            {answer !== null && (
              <p>{answer === q.tile ? '¡Correcto!' : `Era ${tileName(q.tile)}.`}</p>
            )}
            <div className="row">
              <span className="muted">Aciertos: {score.ok} de {score.total}</span>
              <button className="btn" onClick={() => { setQ(randomQuestion()); setAnswer(null); }}>Otra</button>
            </div>
          </>
        )}
      </section>

      <Link href="/aprender/combinaciones" className="btn btn--big">Siguiente: combinaciones →</Link>
    </main>
  );
}
