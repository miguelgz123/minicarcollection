import type { Metadata } from 'next';
import Link from 'next/link';
import { PhotoField, SubmitButton } from '@/components/client';
import { requireUser } from '@/lib/auth';
import { get } from '@/lib/db';
import { CONDITIONS, PACKAGINGS, carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import { ESCALAS, MARCAS_JUGUETE, MARCA_POR_DEFECTO, marcaPorSlug } from '@/lib/marcas.mjs';
import { flat } from '@/lib/safe';
import { addCustomCar } from '@/app/marca-actions';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Añadir un coche a mano') };
}

// Mensajes de error de app/marca-actions.ts (la dirección solo trae el código).
const ERRORES: Record<string, string> = {
  marca: 'Elige el fabricante de la lista.',
  nombre: 'Escribe el nombre del coche (de 2 a 120 caracteres).',
  referencia: 'La referencia puede tener como mucho 40 caracteres.',
  anio: 'El año no es válido.',
  escala: 'La escala no es válida. Escríbela como 1:64.',
  foto: 'No se pudo leer la foto. Prueba con otra.',
  limite: 'Has llegado al límite por ahora. Espera un rato y vuelve a probar.',
  tope: 'Has creado muchas fichas seguidas: como mucho 10 por hora y 30 al día. Vuelve a probar más tarde.',
};

export default async function NuevoCoche({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = flat(await searchParams);
  const marca = marcaPorSlug(sp.marca);
  const desde = sp.desde === 'vender' ? 'vender' : '';
  const qs = new URLSearchParams();
  if (marca) qs.set('marca', marca.slug);
  if (desde) qs.set('desde', desde);
  await requireUser(`/garaje/nuevo${qs.size ? `?${qs}` : ''}`);
  const { t } = await i18n();
  const err = sp.error && Object.hasOwn(ERRORES, sp.error) ? ERRORES[sp.error] : sp.error ? 'No se pudo completar la operación.' : '';
  const back = desde === 'vender' ? '/vender' : marca ? `/descubrir?fab=${marca.slug}` : '/garaje';
  // Sin referencia, si ya había una ficha igual (marca, nombre y año), app/marca-actions.ts la ofrece en vez de duplicarla.
  const igual = sp.existe ? get<{ id: string; name: string; maker: string; year: number | null }>('SELECT id, name, maker, year FROM cars WHERE id = ?', sp.existe) : undefined;

  return (
    <div className="auth panel wide">
      <h1>{t('Añadir un coche a mano')}</h1>
      <p className="muted">{t('Para los coches que no están en el catálogo, sobre todo de marcas sin catálogo abierto. Se crea una ficha con los datos que escribas y el coche entra en tu garaje.')}</p>
      {err && <p className="flash err" role="alert">{t(err)}</p>}
      {igual && (
        <p className="flash" role="status">
          {t('Ya hay una ficha de {marca} con ese nombre y año:', { marca: igual.maker })}{' '}
          <Link href={carUrl(igual.id)}>{igual.name}{igual.year ? ` (${igual.year})` : ''}</Link>.{' '}
          {t('Añádelo a tu garaje desde su ficha. Si es otro coche, escribe su referencia y se creará una ficha nueva.')}
        </p>
      )}
      <form action={addCustomCar} className="form-col">
        {desde && <input type="hidden" name="desde" value={desde} />}
        <label>{t('Fabricante')}
          <select name="marca" required defaultValue={marca?.name ?? MARCA_POR_DEFECTO}>
            {MARCAS_JUGUETE.map((m) => <option key={m.slug} value={m.name}>{m.name}</option>)}
          </select>
        </label>
        <label>{t('Nombre del coche')}
          <input name="nombre" required minLength={2} maxLength={120} placeholder={t('Por ejemplo: Nissan Skyline GT-R R34')} />
        </label>
        <label>{t('Referencia del fabricante (opcional)')}
          <input name="referencia" maxLength={40} aria-describedby="ref-help" />
          <span id="ref-help" className="small">{t('El código de la caja o del blíster. Si ya está en el catálogo, se usa esa ficha y no se crea otra.')}</span>
        </label>
        <div className="row">
          <label>{t('Año (opcional)')}
            <input name="anio" type="number" inputMode="numeric" min={1900} max={new Date().getFullYear() + 2} />
          </label>
          <label>{t('Escala')}
            <select name="escala" defaultValue="1:64">
              <option value="">{t('No lo sé')}</option>
              {ESCALAS.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </label>
        </div>
        <PhotoField help={t('La foto se queda en tu garaje y solo la ve quien pueda ver tu garaje. La ficha del catálogo va sin foto.')} />
        <label>{t('Estado')}<select name="condition" defaultValue="Como nuevo">{CONDITIONS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
        <label>{t('Formato')}<select name="packaging">{PACKAGINGS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
        <p className="small muted">{t('La ficha la verán otros coleccionistas en el catálogo, marcada como añadida por un coleccionista. Escribe solo lo que sepas seguro.')}</p>
        <div className="row">
          <SubmitButton pendingText={t('Guardando…')}>{desde ? t('Añadir y seguir con la venta') : t('Añadir a mi garaje')}</SubmitButton>
          <Link href={back} className="btn ghost">{t('Cancelar')}</Link>
        </div>
      </form>
    </div>
  );
}
