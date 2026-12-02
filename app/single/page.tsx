'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { BotLevel } from '@/engine';
import LocalGame, { type LocalSettings } from '@/ui/LocalGame';

const LEVELS: { id: BotLevel; label: string }[] = [
  { id: 'facil', label: 'Fácil' },
  { id: 'medio', label: 'Medio' },
  { id: 'dificil', label: 'Difícil' },
];
const DEFAULTS: LocalSettings = { levels: ['medio', 'medio', 'medio'], totalHands: 4, minPoints: 8, withFlowers: true, speed: 700 };
const KEY = 'joni-single-settings';

export default function SinglePage() {
  const [settings, setSettings] = useState<LocalSettings>(DEFAULTS);
  const [playing, setPlaying] = useState(false);
  const [perBot, setPerBot] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setSettings({ ...DEFAULTS, ...JSON.parse(saved) });
    } catch { /* sin almacenamiento */ }
  }, []);

  const start = () => {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* nada */ }
    setPlaying(true);
  };

  if (playing) return <main className="table table--game"><LocalGame settings={settings} onExit={() => setPlaying(false)} /></main>;

  const setAll = (l: BotLevel) => setSettings((s) => ({ ...s, levels: [l, l, l] }));
  const setOne = (i: number, l: BotLevel) => setSettings((s) => ({ ...s, levels: s.levels.map((x, j) => (j === i ? l : x)) }));

  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/" className="back">← Inicio</Link>
        <h1>Single</h1>
      </header>

      <section className="panel">
        <h2>Dificultad de las máquinas</h2>
        {!perBot ? (
          <div className="segmented">
            {LEVELS.map((l) => (
              <button key={l.id} className={settings.levels.every((x) => x === l.id) ? 'on' : ''} onClick={() => setAll(l.id)}>{l.label}</button>
            ))}
          </div>
        ) : (
          ['Bambú', 'Loto', 'Dragón'].map((n, i) => (
            <div key={n} className="row">
              <span>{n}</span>
              <div className="segmented">
                {LEVELS.map((l) => (
                  <button key={l.id} className={settings.levels[i] === l.id ? 'on' : ''} onClick={() => setOne(i, l.id)}>{l.label}</button>
                ))}
              </div>
            </div>
          ))
        )}
        <label className="check">
          <input type="checkbox" checked={perBot} onChange={(e) => setPerBot(e.target.checked)} /> Elegir por máquina
        </label>
      </section>

      <section className="panel">
        <h2>Partida</h2>
        <div className="segmented">
          <button className={settings.totalHands === 4 ? 'on' : ''} onClick={() => setSettings((s) => ({ ...s, totalHands: 4 }))}>Corta (4 manos)</button>
          <button className={settings.totalHands === 16 ? 'on' : ''} onClick={() => setSettings((s) => ({ ...s, totalHands: 16 }))}>Completa (16)</button>
        </div>
        <div className="row">
          <span>Puntos mínimos para ganar</span>
          <div className="segmented">
            {[8, 0].map((n) => (
              <button key={n} className={settings.minPoints === n ? 'on' : ''} onClick={() => setSettings((s) => ({ ...s, minPoints: n }))}>{n === 8 ? '8 (MCR)' : 'Sin mínimo'}</button>
            ))}
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={settings.withFlowers} onChange={(e) => setSettings((s) => ({ ...s, withFlowers: e.target.checked }))} /> Jugar con flores
        </label>
        <div className="row">
          <span>Velocidad de las máquinas</span>
          <div className="segmented">
            {[[1200, 'Lenta'], [700, 'Normal'], [300, 'Rápida']].map(([ms, label]) => (
              <button key={ms} className={settings.speed === ms ? 'on' : ''} onClick={() => setSettings((s) => ({ ...s, speed: ms as number }))}>{label}</button>
            ))}
          </div>
        </div>
      </section>

      <button className="btn btn--big" onClick={start}>Empezar partida</button>
    </main>
  );
}
