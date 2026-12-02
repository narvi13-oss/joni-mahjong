'use client';

import { useEffect, useState } from 'react';

/** Pantalla de carga: 🫰 girando sobre el tapete. Se ve al abrir la app y se desvanece. */
export default function Splash() {
  const [phase, setPhase] = useState<'visible' | 'leaving' | 'gone'>('visible');

  useEffect(() => {
    const leave = setTimeout(() => setPhase('leaving'), 1300);
    const gone = setTimeout(() => setPhase('gone'), 1800);
    return () => {
      clearTimeout(leave);
      clearTimeout(gone);
    };
  }, []);

  if (phase === 'gone') return null;
  return (
    <div className={`splash ${phase === 'leaving' ? 'splash--leaving' : ''}`} role="status" aria-label="Cargando">
      <span className="spinner" aria-hidden="true">🫰</span>
    </div>
  );
}
