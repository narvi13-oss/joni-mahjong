import Link from 'next/link';

export default function OnlinePage() {
  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/" className="back">← Inicio</Link>
        <h1>Online</h1>
      </header>
      <section className="panel">
        <h2>En construcción</h2>
        <p className="muted">
          Salas con código para jugar con amigos (de 1 a 4 personas, el resto máquinas), con apuesta opcional de
          dinero ficticio. Solo para usuarios aprobados.
        </p>
      </section>
    </main>
  );
}
