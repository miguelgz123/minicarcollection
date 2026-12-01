import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarCard, ShowTile } from '@/components/ui';
import { get } from '@/lib/db';
import { garageOf, listings } from '@/lib/queries';
import { TIER_LABEL, carUrl, eur, num } from '@/lib/format';
import { currentUser } from '@/lib/auth';

type Owner = { id: number; username: string; location: string | null; public: number; created_at: string };
const TIER_ORDER = ['sth', 'rlc', 'convention', 'redline', 'th', 'premium', 'vintage', 'mainline'];
const find = (name: string) =>
  get<Owner>('SELECT id, username, location, public, created_at FROM users WHERE username = ?', decodeURIComponent(name).toLowerCase());

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const o = find((await params).name);
  // Un garaje privado no revela ni que existe.
  return { title: o?.public ? `El garaje de ${o.username}` : 'Garaje no disponible' };
}

export default async function GarajePublico({ params, searchParams }: {
  params: Promise<{ name: string }>; searchParams: Promise<{ tipo?: string }>;
}) {
  const owner = find((await params).name);
  const viewer = await currentUser();
  const mine = !!owner && viewer?.id === owner.id;
  if (!owner || (!owner.public && !mine)) notFound();
  const { tipo } = await searchParams;

  const items = garageOf(owner.id, 'valor');
  const units = items.reduce((a, i) => a + i.qty, 0);
  const models = new Set(items.map((i) => i.casting)).size;
  const tiers = TIER_ORDER.map((t) => [t, items.filter((i) => i.tier === t).length] as const).filter(([, n]) => n > 0);
  const shown = tipo ? items.filter((i) => i.tier === tipo) : items;
  const selling = listings({ where: `l.status = 'active' AND l.seller_id = ?`, params: [owner.id], limit: 12 });
  const base = `/u/${encodeURIComponent(owner.username)}`;

  return (
    <>
      {mine && (
        <p className={`flash ${owner.public ? 'ok' : 'err'}`} role="status">
          {owner.public
            ? 'Así ven tu garaje los demás. No se muestra lo que pagaste ni tus notas.'
            : 'Tu garaje es privado: esta vista previa solo la ves tú.'}{' '}
          <Link href="/garaje">Volver a mi garaje</Link>
        </p>
      )}
      <section className="pub-head">
        <div>
          <h1>El garaje de {owner.username}</h1>
          <p className="muted">
            {owner.location && <>{owner.location} · </>}coleccionista en Garaje 1:64 desde {new Date(owner.created_at.replace(' ', 'T') + 'Z').getFullYear()}
          </p>
        </div>
        <ul className="stats">
          <li><strong>{num(units)}</strong> {units === 1 ? 'coche' : 'coches'}</li>
          <li><strong>{num(models)}</strong> {models === 1 ? 'modelo' : 'modelos'}</li>
          <li><strong>{num(selling.length)}</strong> a la venta</li>
        </ul>
      </section>

      {selling.length > 0 && (
        <section>
          <div className="sec-head"><h2>A la venta</h2></div>
          <div className="grid">
            {selling.map((l, i) => (
              <CarCard key={l.id} car={{ ...l, id: l.car_id }} href={`/anuncio/${l.id}`} eager={i < 6}>
                <strong>{eur(l.price)}</strong>
                <span className="muted small">{l.packaging} · {l.condition}</span>
              </CarCard>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="sec-head"><h2>La colección</h2></div>
        {items.length === 0 ? (
          <p className="empty">Este garaje todavía está vacío.</p>
        ) : (
          <>
            {tiers.length > 1 && (
              <p className="sortbar" role="group" aria-label="Filtrar por tipo">
                <Link href={base} className={!tipo ? 'on' : ''}>Todos</Link>
                {tiers.map(([t, n]) => (
                  <Link key={t} href={`${base}?tipo=${t}`} className={tipo === t ? 'on' : ''} aria-current={tipo === t ? 'true' : undefined}>
                    {TIER_LABEL[t]} <span className="count">{n}</span>
                  </Link>
                ))}
              </p>
            )}
            <div className="wall">
              {shown.map((it, i) => <ShowTile key={it.gid} item={{ ...it, listing_id: null, model: null }} href={carUrl(it.id)} eager={i < 12} />)}
            </div>
          </>
        )}
      </section>

      {!viewer && (
        <section className="hero compact">
          <h2>¿Tú también coleccionas?</h2>
          <p>Guarda tus coches, mira cuánto valen y enseña tu vitrina.</p>
          <p className="row"><Link href="/registro" className="btn">Crear mi garaje gratis</Link></p>
        </section>
      )}
    </>
  );
}
