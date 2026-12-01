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
import { CONDITIONS, PACKAGINGS, carUrl, eur } from '@/lib/format';
import { requireUser } from '@/lib/auth';
import { removeFromGarage, removeGaragePhoto, removeModel, requestModel, saveGaragePhoto, updateGarage } from '@/app/actions';

export const metadata: Metadata = { title: 'Mi coche' };

type Row = { id: number; car_id: string; condition: string; packaging: string; qty: number; paid: number | null; note: string | null; photo: string | null };

export default async function EditarGaraje({ params, searchParams }: { params: Promise<{ gid: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const gid = Number((await params).gid);
  const user = await requireUser(`/garaje/${gid}`);
  const g = get<Row>('SELECT * FROM garage WHERE id = ? AND user_id = ?', gid, user.id);
  const car = g && getCar(g.car_id);
  if (!g || !car) notFound();
  const listing = get<{ id: number }>(`SELECT id FROM listings WHERE garage_id = ? AND status = 'active'`, gid);
  return (
    <>
      <p className="crumbs"><Link href="/garaje">Mi garaje</Link> › {car.name}</p>
      <div className="detail">
        <div className="form-col">
          <Flash ok={sp.ok} error={sp.error} />
          <div className="detail-img"><CarImage src={g.photo ? ownPhoto(g.id, g.photo) : car.image_url} alt={car.name} color={car.color} width={900} eager /></div>
          <PhotoUpload gid={g.id} action={saveGaragePhoto} has={!!g.photo} />
          {MODEL3D_ENABLED && (
          <section className="panel m3d-panel">
            <h2>Modelo 3D <span className="beta">piloto</span></h2>
            <Model3D gid={g.id} name={car.name} photo={g.photo ? ownPhoto(g.id, g.photo) : car.image_url}
              initial={modelState(g.id)} request={requestModel} remove={removeModel} />
          </section>
          )}
          {g.photo && (
            <form action={removeGaragePhoto}>
              <input type="hidden" name="gid" value={g.id} />
              <button className="link">Quitar mi foto y volver a la del catálogo</button>
            </form>
          )}
        </div>
        <div className="form-col">
          <form action={updateGarage} className="panel form-col">
            <h1>{car.name}</h1>
            <p className="muted">{[car.year, car.series, car.color].filter(Boolean).join(' · ')}</p>
            <div className="price-box flush">
              {g.paid != null && (
                <div><span className="muted small">Pagaste</span><strong className="big">{eur(g.paid)}</strong></div>
              )}
              <div>
                <span className="muted small">En el mercado</span>
                {listing ? <Link href={`/anuncio/${listing.id}`}>Lo tienes en venta →</Link> : <Link href={`/vender?garaje=${g.id}`}>Ponerlo en venta →</Link>}
              </div>
            </div>
            <input type="hidden" name="gid" value={g.id} />
            <div className="form-grid">
              <label>Estado<select name="condition" defaultValue={g.condition}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>Formato<select name="packaging" defaultValue={g.packaging}>{PACKAGINGS.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>Unidades<input name="qty" type="number" min="1" max="99" defaultValue={g.qty} /></label>
              <label>Pagué por unidad (€)<input name="paid" inputMode="decimal" defaultValue={g.paid ?? ''} placeholder="opcional" /></label>
            </div>
            <label>Nota<input name="note" maxLength={200} defaultValue={g.note ?? ''} placeholder="Dónde lo compraste, detalles…" /></label>
            <div className="row">
              <SubmitButton pendingText="Guardando…">Guardar cambios</SubmitButton>
              <Link href="/garaje" className="btn ghost">Cancelar</Link>
            </div>
          </form>
          <div className="row between">
            <Link href={carUrl(car.id)}>Ver ficha del coche →</Link>
            <form action={removeFromGarage}>
              <input type="hidden" name="gid" value={g.id} />
              <ConfirmButton
                className="btn ghost danger-text"
                danger
                title={`¿Quitar ${car.name} del garaje?`}
                body={<p>{listing ? 'Este coche tiene un anuncio activo, que también se retirará. ' : ''}Se borrará de tu colección junto con lo que anotaste (precio pagado, nota).</p>}
                confirmLabel="Sí, quitar"
              >
                Quitar del garaje
              </ConfirmButton>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
