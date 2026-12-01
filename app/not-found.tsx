import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="empty" style={{ marginTop: 40 }}>
      <h1>Aquí no hay ningún coche</h1>
      <p>La página que buscas no existe o el anuncio ya no está disponible.</p>
      <p className="row center">
        <Link href="/catalogo" className="btn">Buscar en el catálogo</Link>
        <Link href="/mercado" className="btn ghost">Ir al mercado</Link>
      </p>
    </div>
  );
}
