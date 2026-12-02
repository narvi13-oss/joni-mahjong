import Link from 'next/link';

const LESSONS = [
  { href: '/aprender/fichas', n: 1, title: 'Conoce las fichas', text: 'Los tres palos, los vientos, los dragones y las flores. Con un mini juego para practicar.' },
  { href: '/aprender/combinaciones', n: 2, title: 'Forma combinaciones', text: 'Chow, pung, kong y pareja: las piezas de una mano ganadora.' },
  { href: '/aprender/partida', n: 3, title: 'Partida guiada', text: 'Juega contra 3 máquinas fáciles con un tutor que te aconseja y explica cada jugada.' },
  { href: '/aprender/puntos', n: 4, title: 'Puntuación MCR', text: 'Cómo se llega a 8 puntos, las combinaciones más comunes y cómo se paga.' },
];

export default function AprenderPage() {
  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/" className="back">← Inicio</Link>
        <h1>Aprender</h1>
      </header>
      <p className="page__note">
        Para ganar necesitas <strong>4 combinaciones + 1 pareja</strong> (14 fichas) que valgan al menos 8 puntos. Ve paso a paso:
      </p>
      <div className="lessons">
        {LESSONS.map((l) => (
          <Link key={l.href} href={l.href} className="lesson">
            <span className="lesson__n">{l.n}</span>
            <span>
              <strong>{l.title}</strong>
              <small>{l.text}</small>
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
