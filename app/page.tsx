import Link from 'next/link';

const MODES = [
  { href: '/aprender', title: 'Aprender', subtitle: 'Desde cero, con tutor', emoji: '🎓' },
  { href: '/single', title: 'Single', subtitle: 'Contra 3 máquinas', emoji: '🀄' },
  { href: '/online', title: 'Online', subtitle: 'Con tus amigos', emoji: '🌐' },
];

export default function Home() {
  return (
    <main className="table home">
      <h1 className="sr-only">Joni&apos;s Mahjong</h1>
      <div className="home__emblem">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/horizontal.png" alt="Joni's Mahjong" width={952} height={464} />
      </div>
      <nav className="home__modes" aria-label="Modos de juego">
        {MODES.map((m) => (
          <Link key={m.href} href={m.href} className="mode-btn">
            <span className="mode-btn__emoji" aria-hidden="true">{m.emoji}</span>
            <span className="mode-btn__text">
              <strong>{m.title}</strong>
              <small>{m.subtitle}</small>
            </span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
