'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { dealHand, isWinningShape, tileName, waitingTiles } from '@/engine';
import TileView from '@/ui/TileView';

const randomSeed = () => Math.floor(Math.random() * 1e9);

/**
 * Modo Single (en construcción). De momento: reparto de prueba con el motor real,
 * para ver las fichas y comprobar que el reparto y la detección de manos funcionan.
 */
export default function SinglePage() {
  // La semilla se elige en el navegador (no en el servidor) para que no cambie al hidratar.
  const [seed, setSeed] = useState<number | null>(null);
  useEffect(() => setSeed(randomSeed()), []);

  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/" className="back">← Inicio</Link>
        <h1>Single</h1>
      </header>

      <p className="page__note">
        Muy pronto: partida contra 3 máquinas (fácil, medio, difícil). Por ahora, un reparto de prueba con el motor de reglas.
      </p>

      {seed !== null && <TestDeal seed={seed} onRedeal={() => setSeed(randomSeed())} />}
    </main>
  );
}

function TestDeal({ seed, onRedeal }: { seed: number; onRedeal: () => void }) {
  const deal = useMemo(() => dealHand(seed), [seed]);
  const myHand = deal.hands[0];
  const ganadora = isWinningShape(myHand);
  // Sin la última ficha: ¿a qué fichas esperaría?
  const waits = useMemo(() => waitingTiles(myHand.slice(0, 13)), [myHand]);

  return (
    <section className="panel">
      <h2>Tu mano (Este, 14 fichas)</h2>
      <div className="hand">
        {myHand.map((t, i) => <TileView key={i} tile={t} />)}
      </div>
      {deal.flowers[0].length > 0 && (
        <p className="muted">Flores: {deal.flowers[0].map((f) => tileName(f)).join(', ')}</p>
      )}
      <p className="muted">
        ¿Mano ganadora ya? {ganadora ? '¡Sí! (Mahjong de salida)' : 'No'} · Quedan {deal.wall.remaining} fichas en el muro
      </p>
      <p className="muted">
        Esperas si quitas la última ficha:{' '}
        {waits.length ? waits.map((t) => tileName(t)).join(', ') : 'ninguna todavía'}
      </p>
      <button className="btn" onClick={onRedeal}>Repartir otra vez</button>
    </section>
  );
}
