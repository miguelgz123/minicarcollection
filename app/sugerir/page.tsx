import type { Metadata } from 'next';
import Link from 'next/link';
import { SubmitButton } from '@/components/client';
import { requireUser } from '@/lib/auth';
import { carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import { getCar } from '@/lib/queries';
import { MARCAS_JUGUETE, marcaPorSlug } from '@/lib/marcas.mjs';
import { flat } from '@/lib/safe';
import { SUGGEST_KINDS } from '@/lib/social';
import { suggest } from '@/app/social-actions';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mejorar el catálogo') };
}

export default async function Sugerir({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = flat(await searchParams);
  const car = sp.coche ? getCar(sp.coche) : undefined;
  const { t } = await i18n();
  const back = car ? carUrl(car.id) : '/descubrir';
  if (sp.ok) {
    return (
      <div className="auth panel">
        <h1>{t('¡Gracias!')}</h1>
        <p>{t('Hemos recibido tu aviso. Lo revisará una persona y corregiremos el catálogo si procede.')}</p>
        <p><Link href={back} className="btn">{t('Volver')}</Link></p>
      </div>
    );
  }
  await requireUser(`/sugerir${car ? `?coche=${encodeURIComponent(car.id)}` : ''}`);
  return (
    <div className="auth panel wide">
      <h1>{t('Mejorar el catálogo')}</h1>
      <p className="muted">
        {car ? <>{t('Sobre')}: <strong>{[car.name, car.year].filter(Boolean).join(' ')}</strong>{car.series && ` · ${car.series}`}</> : t('¿Falta un coche o hay algo mal? Cuéntanoslo y lo corregimos.')}
      </p>
      {sp.error && (
        <p className="flash err" role="alert">
          {sp.error === 'limite' ? t('Has enviado muchos avisos hoy. Vuelve mañana.') : sp.error === 'url' ? t('El enlace debe empezar por http:// o https://') : t('Elige qué ocurre y explícalo con al menos 10 caracteres.')}
        </p>
      )}
      <form action={suggest} className="form-col">
        {car && <input type="hidden" name="car_id" value={car.id} />}
        <label>{t('Qué ocurre')}
          <select name="kind" required defaultValue={car ? '' : SUGGEST_KINDS[1]}>
            <option value="" disabled>{t('Elige una opción')}</option>
            {SUGGEST_KINDS.filter((k, i) => car || i === 1 || i === 4).map((k) => <option key={k} value={k}>{t(k)}</option>)}
          </select>
        </label>
        {!car && (
          <label>{t('Fabricante')}
            <select name="marca" defaultValue={marcaPorSlug(sp.marca)?.name ?? ''}>
              <option value="">{t('No lo sé o no está en la lista')}</option>
              {MARCAS_JUGUETE.map((m) => <option key={m.slug} value={m.name}>{m.name}</option>)}
            </select>
            <span className="small">{t('Si ya lo tienes, puedes')} <Link href={`/garaje/nuevo${marcaPorSlug(sp.marca) ? `?marca=${marcaPorSlug(sp.marca)!.slug}` : ''}`}>{t('añadirlo a mano a tu garaje')}</Link> {t('y su ficha entra en el catálogo al momento.')}</span>
          </label>
        )}
        <label>{t('Detalles')}
          <textarea name="details" rows={5} required minLength={10} maxLength={1500} placeholder={t('Nombre, año, serie, color, referencia… todo lo que sepas.')} />
        </label>
        <label>{t('Enlace donde se pueda comprobar (opcional)')}
          <input name="url" type="url" maxLength={300} placeholder="https://" />
        </label>
        <div className="row">
          <SubmitButton pendingText={t('Enviando…')}>{t('Enviar aviso')}</SubmitButton>
          <Link href={back} className="btn ghost">{t('Cancelar')}</Link>
        </div>
      </form>
    </div>
  );
}
