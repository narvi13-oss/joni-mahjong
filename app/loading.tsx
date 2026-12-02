/** Mientras carga una pantalla: el mismo 🫰 girando. */
export default function Loading() {
  return (
    <div className="splash" role="status" aria-label="Cargando">
      <span className="spinner" aria-hidden="true">🫰</span>
    </div>
  );
}
