import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard } from '@/components/ui';
import { FilterForm } from '@/components/client';
import { listings } from '@/lib/queries';
import { PACKAGINGS, TIER_LABEL, eur } from '@/lib/format';

type SP = Promise<Record<string, string | undefined>>;

export const metadata: Metadata = { title: 'Mercado' };

export default async function Mercado({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const where = [`l.status = 'active'`];
  const params: (string | number)[] = [];
  if (sp.q?.trim()) {
    where.push(`(c.name LIKE ? OR c.series LIKE ? OR c.color LIKE ?)`);
    const like = `%${sp.q.trim()}%`;
    params.push(like, like, like);
  }
  if (sp.tier) { where.push('c.tier = ?'); params.push(sp.tier); }
  if (sp.pack && PACKAGINGS.includes(sp.pack)) { where.push('l.packaging = ?'); params.push(sp.pack); }
  const max = Number((sp.max ?? '').replace(',', '.'));
  if (max > 0) { where.push('l.price <= ?'); params.push(max); }
  const order = ({ barato: 'l.price ASC', caro: 'l.price DESC' } as Record<string, string>)[sp.orden ?? ''];
  const filtered = !!(sp.q?.trim() || sp.tier || sp.pack || max > 0);
  const items = listings({ where: where.join(' AND '), params, order, limit: 120 });
  return (
    <>
      <div className="sec-head">
        <h1>Mercado</h1>
        <Link href="/vender" className="btn">Vender un coche</Link>
      </div>
      <FilterForm action="/mercado">
        <input name="q" type="search" defaultValue={sp.q} placeholder="Buscar entre los anuncios…" aria-label="Buscar entre los anuncios" />
        <select name="tier" defaultValue={sp.tier ?? ''} aria-label="Tipo">
          <option value="">Todos los tipos</option>
          {Object.entries(TIER_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="pack" defaultValue={sp.pack ?? ''} aria-label="Formato">
          <option value="">Suelto o en blíster</option>
          {PACKAGINGS.map((p) => <option key={p}>{p}</option>)}
        </select>
        <input name="max" inputMode="decimal" defaultValue={sp.max} placeholder="Precio máx. €" aria-label="Precio máximo en euros" className="narrow" />
        <select name="orden" defaultValue={sp.orden ?? ''} aria-label="Orden">
          <option value="">Más recientes</option>
          <option value="barato">Más baratos</option>
          <option value="caro">Más caros</option>
        </select>
        <button className="btn">Buscar</button>
      </FilterForm>
      <p className="muted" role="status">
        {items.length} {items.length === 1 ? 'anuncio' : 'anuncios'}{items.length === 120 ? ' (se muestran los 120 primeros; afina con los filtros)' : ''}
        {filtered && <> · <Link href="/mercado">quitar filtros</Link></>}
      </p>
      <div className="grid">
        {items.map((l, i) => {
          return (
            <CarCard key={l.id} car={{ ...l, id: l.car_id }} href={`/anuncio/${l.id}`} eager={i < 8}>
              <div>
                <strong>{eur(l.price)}</strong>
                <p className="muted small">{l.packaging} · {l.condition} · @{l.seller}</p>
              </div>
            </CarCard>
          );
        })}
      </div>
      {items.length === 0 && (
        <p className="empty">No hay anuncios con esos filtros. <Link href="/mercado">Ver todos los anuncios</Link>.</p>
      )}
    </>
  );
}
