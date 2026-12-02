import Link from 'next/link';

export default function AprenderPage() {
  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/" className="back">← Inicio</Link>
        <h1>Aprender</h1>
      </header>
      <section className="panel">
        <h2>En construcción</h2>
        <ol className="steps">
          <li>Conoce las fichas</li>
          <li>Forma combinaciones</li>
          <li>Partida guiada contra 3 máquinas</li>
          <li>Puntuación MCR</li>
        </ol>
      </section>
    </main>
  );
}
