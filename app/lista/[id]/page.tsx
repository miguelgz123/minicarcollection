import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmButton, CopyLink, SubmitButton } from '@/components/client';
import { CarCard } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { marks } from '@/lib/queries';
import { flat } from '@/lib/safe';
import { getList, listCars } from '@/lib/social';
import { deleteList, removeFromList, updateList } from '@/app/social-actions';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await currentUser();
  const l = getList(Number((await params).id), user?.id);
  const { t } = await i18n();
  return { title: l ? l.name : t('Lista no disponible'), robots: l?.public ? undefined : { index: false } };
}

export default async function Lista({ params, searchParams }: Props) {
  const id = Number((await params).id);
  const sp = flat(await searchParams);
  const user = await currentUser();
  const l = getList(id, user?.id);
  if (!l) notFound();
  const mine = user?.id === l.user_id;
  const { t, tn } = await i18n();
  const cars = listCars(l.id);
  const m = marks(user?.id, cars.map((c) => c.id));
  const selling = cars.filter((c) => m.offers[c.id]).length;
  return (
    <>
      <p className="crumbs">
        {mine ? <Link href="/listas">{t('Mis listas')}</Link> : <Link href={`/u/${encodeURIComponent(l.owner)}`}>@{l.owner}</Link>} › {l.name}
      </p>
      <section className="pub-head">
        <div>
          <p className="eyebrow">{t('Lista')} · {l.public ? t('Pública') : t('Privada')}</p>
          <h1>{l.name}</h1>
          <p className="muted">
            {!mine && <>{t('de')} <Link href={`/u/${encodeURIComponent(l.owner)}`}>@{l.owner}</Link> · </>}
            {tn(cars.length, '{n} coche', '{n} coches')}{selling > 0 && ` · ${tn(selling, '{n} con vendedor ahora', '{n} con vendedor ahora')}`}
          </p>
          {l.note && <p className="bio">{l.note}</p>}
        </div>
        {l.public ? <CopyLink path={`/lista/${l.id}`} /> : null}
      </section>
      {sp.ok && <p className="flash ok" role="status">{t('Cambios guardados.')}</p>}

      {mine && (
        <details className="panel profile-edit">
          <summary>{t('Editar la lista')}</summary>
          <form action={updateList} className="form-col">
            <input type="hidden" name="list" value={l.id} />
            <label>{t('Nombre')}<input name="name" required maxLength={60} defaultValue={l.name} /></label>
            <label>{t('Descripción (opcional)')}<textarea name="note" rows={2} maxLength={300} defaultValue={l.note ?? ''} /></label>
            <label className="check"><input type="checkbox" name="public" value="1" defaultChecked={!!l.public} /> {t('Pública: cualquiera con el enlace puede verla y sale en mi perfil')}</label>
            <div><SubmitButton pendingText={t('Guardando…')}>{t('Guardar cambios')}</SubmitButton></div>
          </form>
          <form action={deleteList} style={{ marginTop: 14 }}>
            <input type="hidden" name="list" value={l.id} />
            <ConfirmButton className="btn ghost danger-text" danger title={t('¿Borrar la lista «{name}»?', { name: l.name })} confirmLabel={t('Sí, borrar')}
              body={<p>{t('Se borra la lista, no los coches de tu garaje.')}</p>}>
              {t('Borrar la lista')}
            </ConfirmButton>
          </form>
        </details>
      )}

      {cars.length === 0 ? (
        <div className="empty">
          <p><strong>{t('Esta lista está vacía.')}</strong></p>
          {mine && <p>{t('Abre la ficha de un coche y pulsa «Guardar en una lista».')} <Link href="/descubrir">{t('Explorar el catálogo')}</Link></p>}
        </div>
      ) : (
        <div className="grid">
          {cars.map((c, i) => (
            <div key={c.id} className="list-item">
              <CarCard car={c} marks={m} eager={i < 8} />
              {mine && (
                <form action={removeFromList}>
                  <input type="hidden" name="list" value={l.id} />
                  <input type="hidden" name="car_id" value={c.id} />
                  <button className="link small" aria-label={t('Quitar {name} de la lista', { name: c.name })}>{t('Quitar de la lista')}</button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
