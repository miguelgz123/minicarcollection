import type { Metadata } from 'next';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { SubmitButton } from '@/components/client';
import { requireUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { MAX_LISTS, listsOf } from '@/lib/social';
import { createList } from '@/app/social-actions';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mis listas') };
}

export default async function Listas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser('/listas');
  const sp = flat(await searchParams);
  const { t, tn } = await i18n();
  const lists = listsOf(user.id);
  return (
    <>
      <div className="sec-head">
        <h1>{t('Mis listas')}</h1>
        <Link href="/garaje" className="link-arrow">{t('Mi garaje')}</Link>
      </div>
      <p className="muted">{t('Agrupa coches como quieras: los que buscas para un proyecto, los que llevas a una feria, tus favoritos de una marca… Cada lista es privada salvo que la hagas pública.')}</p>
      {sp.ok === 'borrada' && <p className="flash ok" role="status">{t('Lista borrada.')}</p>}
      {sp.error && <p className="flash err" role="alert">{sp.error === 'limite' ? t('Has llegado al máximo de {n} listas.', { n: MAX_LISTS }) : t('Ponle un nombre a la lista.')}</p>}

      <form action={createList} className="panel row list-new">
        <input name="name" required maxLength={60} placeholder={t('Nombre de la lista nueva')} aria-label={t('Nombre de la lista nueva')} />
        <label className="check"><input type="checkbox" name="public" value="1" /> {t('Pública')}</label>
        <SubmitButton pendingText={t('Creando…')}>{t('Crear lista')}</SubmitButton>
      </form>

      {lists.length === 0 ? (
        <div className="empty" style={{ marginTop: 18 }}>
          <p><strong>{t('Aún no tienes listas.')}</strong></p>
          <p>{t('Crea una aquí arriba, o desde la ficha de cualquier coche con «Guardar en una lista».')}</p>
        </div>
      ) : (
        <div className="series-grid" style={{ marginTop: 18 }}>
          {lists.map((l) => (
            <Link key={l.id} href={`/lista/${l.id}`} className="series-card">
              <span className="tile-img"><CarImage src={l.cover} alt="" color={l.cover_color} width={360} /></span>
              <span>
                <strong>{l.name}</strong>
                <span className="muted small">{tn(l.n, '{n} coche', '{n} coches')} · {l.public ? t('Pública') : t('Privada')}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
