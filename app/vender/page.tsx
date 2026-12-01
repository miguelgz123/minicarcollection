import type { Metadata } from 'next';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { CarCard, Flash } from '@/components/ui';
import { get } from '@/lib/db';
import { SubmitButton } from '@/components/client';
import { garageOf, getCar, type Car } from '@/lib/queries';
import { CONDITIONS, PACKAGINGS, eur } from '@/lib/format';
import { requireUser } from '@/lib/auth';
import { createListing } from '@/app/actions';

export const metadata: Metadata = { title: 'Vender un coche' };

type SP = Promise<{ coche?: string; garaje?: string; error?: string }>;

export default async function Vender({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const user = await requireUser('/vender');
  let car: Car | undefined;
  let g: { id: number; car_id: string; condition: string; packaging: string } | undefined;
  if (sp.garaje) {
    g = get('SELECT id, car_id, condition, packaging FROM garage WHERE id = ? AND user_id = ?', Number(sp.garaje), user.id);
    if (g) car = getCar(g.car_id);
  } else if (sp.coche) {
    car = getCar(sp.coche);
  }

  if (!car) {
    const items = garageOf(user.id).filter((i) => !i.listing_id);
    return (
      <>
        <h1>Vender un coche</h1>
        <p className="muted">Elige qué coche de tu garaje quieres anunciar. ¿No lo tienes guardado? Búscalo en el <Link href="/catalogo">catálogo</Link> y pulsa «Vender este coche».</p>
        <div className="grid">
          {items.map((it, i) => (
            <CarCard key={it.gid} car={it} eager={i < 8} href={`/vender?garaje=${it.gid}`}>
              <span className="muted small">{it.packaging} · {it.condition}</span>
            </CarCard>
          ))}
        </div>
        {items.length === 0 && (
          <div className="empty">
            <p><strong>No tienes coches libres para vender.</strong></p>
            <p>Añade coches a tu garaje desde el catálogo, o revisa los que ya tienes anunciados en <Link href="/ventas">Ventas</Link>.</p>
            <p><Link href="/catalogo" className="btn">Ir al catálogo</Link></p>
          </div>
        )}
      </>
    );
  }

  const cheapest = get<{ p: number; n: number }>(`SELECT MIN(price) p, COUNT(*) n FROM listings WHERE car_id = ? AND status = 'active'`, car.id);
  const lastSale = get<{ price: number }>(`SELECT price FROM listings WHERE car_id = ? AND status = 'sold' ORDER BY sold_at DESC LIMIT 1`, car.id);

  return (
    <>
      <p className="crumbs"><Link href="/vender">Vender</Link> › Publicar anuncio</p>
      <h1>Publicar anuncio</h1>
      <Flash error={sp.error} />
      <div className="detail">
        <div className="detail-img"><CarImage src={car.image_url} alt={car.name} color={car.color} width={900} eager /></div>
        <form action={createListing} className="panel form-col">
          <h2>{car.name}</h2>
          <p className="muted">{[car.year, car.series, car.color].filter(Boolean).join(' · ')}</p>
          <ul className="guide">
            <li><span className="muted">Más barato a la venta</span> <strong>{cheapest?.n ? `${eur(cheapest.p)} (${cheapest.n} ${cheapest.n === 1 ? 'anuncio' : 'anuncios'})` : 'nadie lo vende ahora'}</strong></li>
            {lastSale && <li><span className="muted">Última venta aquí</span> <strong>{eur(lastSale.price)}</strong></li>}
          </ul>
          {g ? <input type="hidden" name="gid" value={g.id} /> : <input type="hidden" name="car_id" value={car.id} />}
          <label>Tu precio (€)<input name="price" inputMode="decimal" required defaultValue={(cheapest?.p ?? lastSale?.price)?.toFixed(2).replace('.', ',') ?? ''} placeholder="0,00" aria-describedby="price-help" />
            <span id="price-help" className="small">Tú decides el precio. Arriba tienes lo que piden otros vendedores y la última venta, si las hay.</span></label>
          <label>Estado<select name="condition" defaultValue={g?.condition ?? 'Como nuevo'}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Formato<select name="packaging" defaultValue={g?.packaging ?? 'Suelto'}>{PACKAGINGS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Descripción<textarea name="description" rows={4} maxLength={600} placeholder="Detalles del estado, del cartón, envío…" /></label>
          <div className="row">
            <SubmitButton className="btn big-btn" pendingText="Publicando…">Publicar anuncio</SubmitButton>
            <Link href={g ? '/garaje' : '/vender'} className="btn ghost">Cancelar</Link>
          </div>
        </form>
      </div>
    </>
  );
}
