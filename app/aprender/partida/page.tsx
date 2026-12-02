'use client';

import { useRouter } from 'next/navigation';
import LocalGame from '@/ui/LocalGame';

/** Partida guiada: 3 máquinas fáciles, sin mínimo de puntos y con el tutor activado. */
export default function PartidaGuiadaPage() {
  const router = useRouter();
  return (
    <main className="table table--game">
      <LocalGame
        tutor
        settings={{ levels: ['facil', 'facil', 'facil'], totalHands: 4, minPoints: 0, withFlowers: true, speed: 1100 }}
        onExit={() => router.push('/aprender')}
      />
    </main>
  );
}
