import type { Metadata } from 'next';
import Link from 'next/link';
import { FilterForm } from '@/components/client';
import { UserAvatar } from '@/components/commerce/SellerSettings';
import { countryName, region, regionsFor } from '@/lib/countries';
import { MorePages, Stars } from '@/components/ui';
import { PageHead } from '@/components/estilos/PageHead';
import { scores, searchUsers } from '@/lib/deals';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Coleccionistas') };
}

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ q?: string; venden?: string; garaje?: string }> }) {
  const sp = flat(await searchParams);
  const { t, tn, locale } = await i18n();
  const q = (sp.q ?? '').trim().slice(0, 40);
  const country=region(sp.pais);
  const {users,page,pages} = searchUsers(q, { selling: sp.venden === '1', open: sp.garaje === '1', shops:sp.tiendas==='1', country, page:parseInt(sp.pag??'',10) });
  const href = (n:number) => {
    const params=new URLSearchParams({pag:String(n)});
    if(q) params.set('q',q);
    if(country) params.set('pais',country);
    for(const k of ['venden','garaje','tiendas']) if(sp[k]==='1') params.set(k,'1');
    return '/usuarios?'+params;
  };
  const rep = scores(users.map((u) => u.id));
  return (
    <>
      <PageHead title={t('Coleccionistas')}>
        <nav className="tabs search-tabs" aria-label={t('Qué buscar')}>
          <Link href={q ? `/descubrir?q=${encodeURIComponent(q)}` : '/descubrir'}>{t('Coches')}</Link>
          <Link href="/usuarios" className="on" aria-current="page">{t('Coleccionistas')}</Link>
          <Link href="/siguiendo">{t('Siguiendo')}</Link>
        </nav>
      </PageHead>
      <FilterForm action="/usuarios">
        <input name="q" type="search" defaultValue={q} placeholder={t('Usuario, tienda o ciudad…')} aria-label={t('Buscar coleccionistas')} />
        <select name="pais" defaultValue={country??''} aria-label={t('País de origen')}>
          <option value="">{t('Todos los países')}</option>
          {regionsFor(locale).map(r=><option key={r.code} value={r.code}>{r.name}</option>)}
        </select>
        <label className="check"><input type="checkbox" name="tiendas" value="1" defaultChecked={sp.tiendas==='1'} /> {t('Tiendas')}</label>
        <label className="check"><input type="checkbox" name="venden" value="1" defaultChecked={sp.venden === '1'} /> {t('Con coches a la venta')}</label>
        <label className="check"><input type="checkbox" name="garaje" value="1" defaultChecked={sp.garaje === '1'} /> {t('Con garaje público')}</label>
        <button className="btn">{t('Buscar')}</button>
      </FilterForm>
      {users.length === 0 ? (
        <p className="empty">{t('No hay coleccionistas que coincidan.')} <Link href="/usuarios">{t('Ver todos')}</Link></p>
      ) : (
        <ul className="people">
          {users.map((u) => (
            <li key={u.id}>
              <Link href={`/u/${encodeURIComponent(u.username)}`} className="person">
                <UserAvatar user={u}/>
                <span className="person-main">
                  <strong>{u.shop_name && <>{u.shop_name} · </>}@{u.username}</strong>
                  {u.seller_type==='tienda' && <span className="small">{t('Tienda (profesional)')}</span>}
                  <span className="muted small">{[u.location,countryName(u.country,locale)].filter(Boolean).join(' · ') || t('Ubicación sin indicar')}</span>
                  <Stars score={rep[u.id]} />
                </span>
                <span className="person-side small">
                  {u.selling > 0 && <span className="pill on">{t('{n} a la venta', { n: u.selling })}</span>}
                  {u.public ? <span className="muted">{tn(u.cars, '{n} coche en su garaje', '{n} coches en su garaje')}</span> : <span className="muted">{t('Garaje privado')}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <MorePages page={page} pages={pages} href={href} />
    </>
  );
}
