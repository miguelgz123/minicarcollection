import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { isCurrency, isLocale, makeI18n, type Currency, type Locale } from './i18n/core';

export * from './i18n/core';
export const LANG_COOKIE = 'lang';
export const CUR_COOKIE = 'cur';

// Cambio de referencia del BCE, una vez al día. Si no se puede consultar, se usa el último valor conocido.
const FALLBACK_USD = 1.08;
async function usdRate() {
  try {
    const r = await fetch('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', { next: { revalidate: 86400 }, signal: AbortSignal.timeout(2500) });
    const m = (await r.text()).match(/currency='USD'\s+rate='([\d.]+)'/);
    const v = m ? Number(m[1]) : NaN;
    return v > 0.5 && v < 2 ? v : FALLBACK_USD;
  } catch {
    return FALLBACK_USD;
  }
}

/** Idioma y moneda de la petición: lo que eligió el usuario (cookie) o, si no, el idioma de su navegador. */
export const prefs = cache(async (): Promise<{ locale: Locale; currency: Currency }> => {
  const jar = await cookies();
  const lang = jar.get(LANG_COOKIE)?.value;
  const cur = jar.get(CUR_COOKIE)?.value;
  let locale: Locale = 'es';
  if (isLocale(lang)) locale = lang;
  else {
    // Primer idioma del navegador que tengamos; el resto del mundo ve inglés.
    const accept = ((await headers()).get('accept-language') ?? '').toLowerCase().split(',').map((x) => x.trim().slice(0, 2)).filter(Boolean);
    if (accept.length) locale = accept.find(isLocale) ?? 'en';
  }
  return { locale, currency: isCurrency(cur) ? cur : 'EUR' };
});

/** Para páginas y componentes de servidor: `const { t, tn, money, num, date } = await i18n()`. */
export const i18n = cache(async () => {
  const { locale, currency } = await prefs();
  return makeI18n(locale, currency, currency === 'USD' ? await usdRate() : 1);
});
