import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/estilos/PageHead';
import { makerCounts } from '@/lib/queries';
import { i18n } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Fabricantes') };
}

// Todas las marcas de coches en miniatura que admite el catálogo. Las que no tienen una fuente abierta de la que
// importar fichas existen igual: se puede añadir un coche a mano (con su foto) y su catálogo crece así.
export default async function Marcas() {
  const { t, num } = await i18n();
  const rows = makerCounts();
  return (
    <>
      <PageHead title={t('Fabricantes')} line={t('{n} marcas de coches en miniatura', { n: rows.length })} />
      <ul className="people">
        {rows.map((m) => (
          <li key={m.slug}>
            <Link href={`/descubrir?fab=${m.slug}`} className="person">
              <span className="avatar" aria-hidden="true">{m.name[0]}</span>
              <span className="person-main">
                <strong>{m.name}</strong>
                <span className="muted small">
                  {m.fuente
                    ? t('Fichas de {wiki}, licencia CC BY-SA', { wiki: `${m.name} Wiki` })
                    : t('Sin catálogo abierto: lo hacen los coleccionistas')}
                </span>
              </span>
              <span className="person-side small">
                {m.n > 0
                  ? <span className="muted">{t('{n} fichas', { n: num(m.n) })}</span>
                  : <span className="pill">{t('Catálogo en construcción')}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="muted">
        {t('¿Tienes un coche que no está?')} <Link href="/garaje/nuevo">{t('Añádelo a tu garaje con su foto')}</Link>
        {' · '}<Link href="/sugerir">{t('Sugerir una corrección')}</Link>
      </p>
    </>
  );
}
