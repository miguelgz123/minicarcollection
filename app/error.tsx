'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="empty" style={{ marginTop: 40 }} role="alert">
      <h1>Algo se ha salido de la pista</h1>
      <p>No hemos podido cargar esta página. Tus coches y anuncios están a salvo.</p>
      <p className="row center">
        <button className="btn" onClick={() => reset()}>Reintentar</button>
        <a href="/" className="btn ghost">Ir al inicio</a>
      </p>
    </div>
  );
}
