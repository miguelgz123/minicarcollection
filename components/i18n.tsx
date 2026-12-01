'use client';

import { createContext, useContext, useMemo } from 'react';
import { makeI18n, type Currency, type I18n, type Locale } from '@/lib/i18n/core';

const Ctx = createContext<I18n>(makeI18n('es', 'EUR', 1));

/** Pasa a los componentes de cliente el idioma y la moneda que resolvió el servidor. */
export function I18nProvider({ locale, currency, rate, children }: { locale: Locale; currency: Currency; rate: number; children: React.ReactNode }) {
  const value = useMemo(() => makeI18n(locale, currency, rate), [locale, currency, rate]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** En componentes de cliente: `const { t, tn, money } = useI18n()`. */
export const useI18n = () => useContext(Ctx);

import { usePathname, useSearchParams } from 'next/navigation';
import { CURRENCIES, LOCALES } from '@/lib/i18n/core';
import { setPrefs } from '@/app/actions';

/** Selector de idioma y moneda: se aplica al cambiarlo y vuelve a la misma página. */
export function PrefsSwitch({ compact }: { compact?: boolean }) {
  const { t, locale, currency } = useI18n();
  const path = usePathname();
  const qs = useSearchParams().toString();
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  return (
    <form action={setPrefs} className={`prefs${compact ? ' compact' : ''}`}>
      <input type="hidden" name="back" value={path + (qs ? `?${qs}` : '')} />
      <select name="lang" defaultValue={locale} onChange={submit} aria-label={t('Idioma')}>
        {Object.entries(LOCALES).map(([k, v]) => <option key={k} value={k}>{compact ? k.toUpperCase() : v}</option>)}
      </select>
      <select name="cur" defaultValue={currency} onChange={submit} aria-label={t('Moneda')}>
        {Object.entries(CURRENCIES).map(([k, v]) => <option key={k} value={k}>{compact ? v.slice(0, 1) : v}</option>)}
      </select>
    </form>
  );
}
