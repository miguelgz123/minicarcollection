import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { ConfirmButton, PhotoUpload, SubmitButton } from '@/components/client';
import { Flash } from '@/components/ui';
import { Model3D } from '@/components/Model3D';
import { MODEL3D_ENABLED, modelState } from '@/lib/model3d';
import { get } from '@/lib/db';
import { getCar, ownPhoto } from '@/lib/queries';
import { CONDITIONS, PACKAGINGS, carUrl } from '@/lib/format';
import { requireUser } from '@/lib/auth';
import { removeFromGarage, removeGaragePhoto, removeModel, requestModel, saveGaragePhoto, updateGarage } from '@/app/actions';
import { i18n } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mi coche') };
}

type Row = { id: number; car_id: string; condition: string; packaging: string; qty: number; paid: number | null; note: string | null; photo: string | null };

export default async function EditarGaraje({ params, searchParams }: { params: Promise<{ gid: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = flat(await searchParams);
  const gid = Number((await params).gid);
  const user = await requireUser(`/garaje/${gid}`);
  const { t } = await i18n();
  const g = get<Row>('SELECT * FROM garage WHERE id = ? AND user_id = ?', gid, user.id);
  const car = g && getCar(g.car_id);
  if (!g || !car) notFound();
  const listing = get<{ id: number }>(`SELECT id FROM listings WHERE garage_id = ? AND status = 'active'`, gid);
  return (
    <>
      <p className="crumbs"><Link href="/garaje">{t('Mi garaje')}</Link> › {car.name}</p>
      <div className="detail">
        <div className="form-col">
          <Flash ok={sp.ok} error={sp.error} />
          <div className="detail-img"><CarImage src={g.photo ? ownPhoto(g.id, g.photo) : car.image_url} alt={car.name} color={car.color} width={900} eager /></div>
          <PhotoUpload gid={g.id} action={saveGaragePhoto} has={!!g.photo} />
          {MODEL3D_ENABLED && (
          <section className="panel m3d-panel">
            <h2>{t('Modelo 3D')} <span className="beta">{t('piloto')}</span></h2>
            <Model3D gid={g.id} name={car.name} photo={g.photo ? ownPhoto(g.id, g.photo) : car.image_url}
              initial={modelState(g.id)} request={requestModel} remove={removeModel} />
          </section>
          )}
          {g.photo && (
            <form action={removeGaragePhoto}>
              <input type="hidden" name="gid" value={g.id} />
              <button className="link">{t('Quitar mi foto y volver a la del catálogo')}</button>
            </form>
          )}
        </div>
        <div className="form-col">
          <form action={updateGarage} className="panel form-col">
            <h1>{car.name}</h1>
            <p className="muted">{[car.year, car.series, car.color].filter(Boolean).join(' · ')}</p>
            <p className="row">
              {listing
                ? <Link href={`/anuncio/${listing.id}`} className="btn ghost">{t('Lo tienes en venta · ver anuncio')}</Link>
                : <Link href={`/vender?garaje=${g.id}`} className="btn">{t('Ponerlo en venta')}</Link>}
              <Link href={carUrl(car.id)} className="link-arrow">{t('Ficha y vendedores')}</Link>
            </p>
            <p className="muted small">{t('Estos datos son de tu garaje. El precio y la foto del anuncio se ponen al publicarlo.')}</p>
            <input type="hidden" name="gid" value={g.id} />
            <div className="form-grid">
              <label>{t('Estado')}<select name="condition" defaultValue={g.condition}>{CONDITIONS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
              <label>{t('Formato')}<select name="packaging" defaultValue={g.packaging}>{PACKAGINGS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
              <label>{t('Unidades')}<input name="qty" type="number" min="1" max="99" defaultValue={g.qty} /></label>
            </div>
            <label>{t('Nota')}<input name="note" maxLength={200} defaultValue={g.note ?? ''} placeholder={t('Dónde lo compraste, detalles…')} /></label>
            <details className="ficha-more">
              <summary>{t('Apuntar lo que pagué (privado, solo lo ves tú)')}</summary>
              <label>{t('Pagué por unidad (€)')}<input name="paid" inputMode="decimal" defaultValue={g.paid ?? ''} placeholder={t('opcional')} /></label>
            </details>
            <div className="row">
              <SubmitButton pendingText={t('Guardando…')}>{t('Guardar cambios')}</SubmitButton>
              <Link href="/garaje" className="btn ghost">{t('Cancelar')}</Link>
            </div>
          </form>
          <div className="row between">
            <span />
            <form action={removeFromGarage}>
              <input type="hidden" name="gid" value={g.id} />
              <ConfirmButton
                className="btn ghost danger-text"
                danger
                title={t('¿Quitar {name} del garaje?', { name: car.name })}
                body={<p>{listing ? `${t('Este coche tiene un anuncio activo, que también se retirará.')} ` : ''}{t('Se borrará de tu colección junto con lo que anotaste (precio pagado, nota).')}</p>}
                confirmLabel={t('Sí, quitar')}
              >
                {t('Quitar del garaje')}
              </ConfirmButton>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
