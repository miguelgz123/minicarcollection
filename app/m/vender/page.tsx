import Link from 'next/link';
import { createListing } from '@/app/actions';
import { CarImage } from '@/components/CarImage';
import { MvDemo, MvLogin, MvTop } from '@/components/movil/partes';
import { FotoAnuncio } from '@/components/movil/cliente';
import { currentUser } from '@/lib/auth';
import { getCar } from '@/lib/queries';
import { CONDITIONS, PACKAGINGS } from '@/lib/format';
import { modoOf, one, suggestedPrice, type MvSP } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'Vender' };

export default async function MvVender({ searchParams }: { searchParams: MvSP }) {
  const { t, money } = await i18n();
  const sp = await searchParams;
  const car = one(sp.coche) ? getCar(one(sp.coche)) : undefined;
  const modoDado = !!one(sp.modo);
  const modo = modoOf(sp.modo);
  const user = await currentUser();
  const here = `/m/vender${car ? `?coche=${encodeURIComponent(car.id)}${modoDado ? `&modo=${modo}` : ''}` : ''}`;
  if (!user) {
    return (<><MvTop title={t('Vender')} back="/m" /><MvLogin next={here} why={t('Para poner un coche a la venta necesitas una cuenta.')} /></>);
  }
  if (!car) {
    return (
      <>
        <MvTop title={t('Vender')} back="/m" />
        <section className="mv-empty">
          <p>{t('Haz una foto del coche que quieres vender: lo identificamos y la misma foto sirve para el anuncio.')}</p>
          <Link className="mv-btn block" href="/m/escanear">{t('Escanear el coche')}</Link>
          <Link className="mv-link" href="/vender">{t('Prefiero elegirlo de mi garaje (web)')}</Link>
          <Link className="mv-link" href="/garaje/nuevo?desde=vender">{t('¿No está en el catálogo? Añádelo a mano')}</Link>
        </section>
      </>
    );
  }
  const pack = modo === 'blister' ? 'Blíster' : 'Suelto';
  const cond = modo === 'blister' ? 'Nuevo' : 'Como nuevo';
  const sug = suggestedPrice(car.id, pack);
  return (
    <>
      <MvTop title={t('Vender')} back={`/m/coche/${encodeURIComponent(car.id)}`} sub={car.name} />
      <div className="mv-deal-car">
        <span className="mv-pic"><CarImage src={car.image_url} alt="" color={car.color} width={200} /></span>
        <div><strong>{car.name}</strong><small>{[car.year, car.series].filter(Boolean).join(' · ')}</small></div>
      </div>
      <MvDemo>{t('Con el reconocimiento, la foto rellenará el formato y propondrá el estado. En esta demo los proponemos según el modo del escáner: revísalos.')}</MvDemo>
      <form className="mv-form" action={createListing}>
        <input type="hidden" name="car_id" value={car.id} />
        <FotoAnuncio />
        <fieldset>
          <legend>{t('Formato')} {modoDado && <span className="mv-auto">{t('De tu escaneo')}</span>}</legend>
          <div className="mv-choice">
            {PACKAGINGS.map((p) => <label key={p}><input type="radio" name="packaging" value={p} defaultChecked={p === pack} /><span>{t(p)}</span></label>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t('Estado')} <span className="mv-auto">{t('Propuesta')}</span></legend>
          <div className="mv-choice">
            {CONDITIONS.map((c) => <label key={c}><input type="radio" name="condition" value={c} defaultChecked={c === cond} /><span>{t(c)}</span></label>)}
          </div>
        </fieldset>
        <label>
          <span>{t('Precio')}</span>
          <span className="mv-price-in">
            <input type="number" name="price" inputMode="decimal" min="0.01" max="100000" step="0.01" required defaultValue={sug ? String(sug.price) : ''} placeholder="0" />
            <i>€</i>
          </span>
          <p className="mv-help">
            {sug?.from === 'ventas' && t('Propuesto con la media de {n} ventas reales en la web ({price}).', { n: sug.n, price: money(sug.price) })}
            {sug?.from === 'anuncios' && t('Propuesto con el anuncio más barato que hay ahora en la web ({price}).', { price: money(sug.price) })}
            {!sug && t('Aún no hay ventas ni anuncios de este coche en la web: pon tú el precio.')}
          </p>
        </label>
        <label className="mv-check"><input type="checkbox" name="lot" value="1" /><span>{t('Es un lote de varios coches')}</span></label>
        <label>
          <span>{t('Descripción')} <small>{t('(opcional)')}</small></span>
          <textarea name="description" maxLength={1000} placeholder={t('Detalles que deba saber el comprador')} />
        </label>
        <button className="mv-btn block" type="submit">{t('Publicar anuncio')}</button>
        <p className="mv-help" style={{ marginTop: -8 }}>{t('Se publica de verdad en la web y te lleva a «Mis ventas».')}</p>
      </form>
    </>
  );
}
