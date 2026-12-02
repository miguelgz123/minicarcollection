import type { Metadata } from 'next';
import { TEMAS, TEMA_BASE, pickedEstilo } from '@/lib/estilo';
import { ESTILOS } from '@/components/estilos/data';

export const metadata: Metadata = { title: 'Ejemplos de portada', robots: { index: false } };

const NOTE: Record<string, string> = {
  ferrari: 'Barra negra, fotos a sangre, rótulos anchos, botones de contorno.',
  porsche: 'Titular enorme y ligero, tarjetas redondeadas, blanco que pasa a negro.',
  'aston-martin': 'Verde de carreras, titulares humanistas, carruseles a pantalla completa.',
  mclaren: 'Mucho blanco, marca muy espaciada, piezas de tamaños distintos.',
  bugatti: 'Negro puro, titulares condensados, monoespaciada y botones en píldora.',
  maserati: 'Mayúsculas ligeras gigantes, amarillo solo en el botón.',
  pagani: 'Escenas a pantalla completa, texto fino y espaciado, tono teatral.',
  koenigsegg: 'Titulares en escalera, botones de esquinas cortadas, blanco y negro.',
};

export default async function Estilos() {
  const on = await pickedEstilo();
  const full = (s: string) => (TEMAS as readonly string[]).includes(s);
  return (
    <div className="e-index">
      <p className="eyebrow">Diseño</p>
      <h1>Ejemplos de diseño</h1>
      <p className="muted">Ferrari es el diseño de la web. Los marcados como «web completa» se pueden probar en todas las páginas hasta que vuelvas al de la web; el resto son solo una portada.</p>
      {on && <p><a href="/estilos/usar?e=ninguno" className="btn ghost">Dejar de probar y volver al diseño de la web</a></p>}
      <div className="e-index-grid">
        {ESTILOS.map((e, i) => (
          <a key={e.slug} href={`/estilos/${e.slug}`} className={on === e.slug ? 'on' : ''}>
            <span>{String(i + 1).padStart(2, '0')} · {e.slug === TEMA_BASE ? 'Diseño de la web' : full(e.slug) ? 'Web completa' : 'Solo portada'}{on === e.slug ? ' · Activo' : ''}</span>
            <strong>{e.name}</strong>
            <small>{NOTE[e.slug]}</small>
          </a>
        ))}
      </div>
    </div>
  );
}
