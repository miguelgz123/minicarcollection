import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard } from '@/components/ui';
import { Desplegable, FilterForm } from '@/components/client';
import { listings } from '@/lib/queries';
import { PACKAGINGS, TIER_LABEL } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import { own } from '@/lib/own';
import { flat } from '@/lib/safe';

type SP = Promise<Record<string, string | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mercado') };
}

export default async function Mercado({ searchParams }: { searchParams: SP }) {
  const sp = flat(await searchParams);
  const { t, tn, money } = await i18n();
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
  const order = own<string>({ barato: 'l.price ASC', caro: 'l.price DESC' }, sp.orden);
  const filtered = !!(sp.q?.trim() || sp.tier || sp.pack || max > 0);
  const nFilters = [sp.tier, sp.pack, max > 0].filter(Boolean).length;
  const items = listings({ where: where.join(' AND '), params, order, limit: 120 });
  return (
    <>
      <div className="sec-head">
        <h1>{t('Mercado')}</h1>
        <Link href="/vender" className="btn">{t('Vender un coche')}</Link>
      </div>
      <FilterForm action="/mercado" className="filters fbar">
        <input name="q" type="search" defaultValue={sp.q} placeholder={t('Buscar entre los anuncios…')} aria-label={t('Buscar entre los anuncios')} />
        <Desplegable label={<>{t('Filtros')}{nFilters > 0 && <b>{nFilters}</b>}</>}>
          <div className="drop-grid">
            <label>{t('Tipo')}
              <select name="tier" defaultValue={sp.tier ?? ''}>
                <option value="">{t('Todos los tipos')}</option>
                {Object.entries(TIER_LABEL).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
              </select>
            </label>
            <label>{t('Formato')}
              <select name="pack" defaultValue={sp.pack ?? ''}>
                <option value="">{t('Suelto o en blíster')}</option>
                {PACKAGINGS.map((p) => <option key={p} value={p}>{t(p)}</option>)}
              </select>
            </label>
            <label>{t('Precio máximo en euros')}
              <input name="max" inputMode="decimal" defaultValue={sp.max} placeholder={t('Precio máx. €')} />
            </label>
          </div>
        </Desplegable>
        <select name="orden" defaultValue={sp.orden ?? ''} aria-label={t('Orden')}>
          <option value="">{t('Más recientes')}</option>
          <option value="barato">{t('Más baratos')}</option>
          <option value="caro">{t('Más caros')}</option>
        </select>
        <button className="btn">{t('Buscar')}</button>
      </FilterForm>
      <p className="muted" role="status">
        {tn(items.length, '{n} anuncio', '{n} anuncios')}{items.length === 120 ? ` ${t('(se muestran los 120 primeros; afina con los filtros)')}` : ''}
        {filtered && <> · <Link href="/mercado">{t('quitar filtros')}</Link></>}
      </p>
      <div className="grid">
        {items.map((l, i) => {
          return (
            <CarCard key={l.id} car={{ ...l, id: l.car_id }} href={`/anuncio/${l.id}`} eager={i < 8}>
              <div>
                <strong>{money(l.price)}</strong>
                <p className="muted small">{t(l.packaging)} · {t(l.condition)} · @{l.seller}</p>
              </div>
            </CarCard>
          );
        })}
      </div>
      {items.length === 0 && (
        <p className="empty">{t('No hay anuncios con esos filtros.')} <Link href="/mercado">{t('Ver todos los anuncios')}</Link>.</p>
      )}
    </>
  );
}
