// Núcleo de idioma y moneda, sin dependencias del servidor: lo usan igual páginas y componentes de cliente.
//
// Los textos se escriben en español en el propio código y esa frase es la clave de traducción:
//   t('Mis tratos')                          → 'My deals'
//   t('Tienes {n} de {total}', { n, total }) → 'You have 3 of 10'
//   tn(n, '{n} coche', '{n} coches')         → '1 car' / '5 cars'
// Añadir un idioma es añadir un diccionario como lib/i18n/en.ts; lo que falte se muestra en español.
import { EN } from './en';

export const LOCALES = { es: 'Español', en: 'English' } as const;
export type Locale = keyof typeof LOCALES;
export const CURRENCIES = { EUR: '€ EUR', USD: '$ USD' } as const;
export type Currency = keyof typeof CURRENCIES;
export const isLocale = (v: unknown): v is Locale => typeof v === 'string' && Object.hasOwn(LOCALES, v);
export const isCurrency = (v: unknown): v is Currency => typeof v === 'string' && Object.hasOwn(CURRENCIES, v);

const DICTS: Record<Locale, Record<string, string> | null> = { es: null, en: EN };
const TAG: Record<Locale, string> = { es: 'es-ES', en: 'en-US' };
const missing = new Set<string>();

export type Vars = Record<string, string | number | null | undefined>;
export type I18n = ReturnType<typeof makeI18n>;

/** `rate`: cuántas unidades de `currency` es 1 €. Los precios se guardan siempre en euros. */
export function makeI18n(locale: Locale, currency: Currency, rate: number) {
  const dict = DICTS[locale];
  const tag = TAG[locale];
  const t = (s: string, vars?: Vars) => {
    let out = s;
    if (dict) {
      if (Object.hasOwn(dict, s)) out = dict[s];
      else if (process.env.NODE_ENV !== 'production' && !missing.has(s)) {
        missing.add(s);
        console.warn(`[i18n] sin traducir (${locale}): ${s}`);
      }
    }
    return vars ? out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? m : String(vars[k]))) : out;
  };
  const tn = (n: number, one: string, other: string, vars?: Vars) => t(n === 1 ? one : other, { n: num(n), ...vars });
  const NUM = new Intl.NumberFormat(tag, { useGrouping: 'always' } as Intl.NumberFormatOptions);
  const CUR = new Intl.NumberFormat(tag, { style: 'currency', currency, useGrouping: 'always' } as Intl.NumberFormatOptions);
  const num = (n: number) => NUM.format(n);
  /** Importe guardado en euros, mostrado en la moneda elegida. En otra moneda es orientativo y se marca con «≈». */
  const money = (n: number | null | undefined) =>
    n == null ? '—' : currency === 'EUR' ? CUR.format(n) : `≈ ${CUR.format(n * rate)}`;
  const parse = (s: string) => new Date(s.replace(' ', 'T') + 'Z');
  const date = (s: string | null | undefined) =>
    s ? parse(s).toLocaleDateString(tag, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const dateTime = (s: string) =>
    parse(s).toLocaleString(tag, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const decimal = (n: number, digits = 1) => n.toLocaleString(tag, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return { locale, currency, rate, tag, t, tn, num, money, date, dateTime, decimal };
}
