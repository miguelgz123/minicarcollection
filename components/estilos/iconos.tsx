/**
 * Iconos de la barra superior (Miguel, 10 dic): los de siempre, en el estilo de Feather/Lucide
 * (lienzo de 24, trazo redondeado, sin relleno). Grosor y tamaño los pone el CSS, igual para todos.
 * Van en un archivo sin dependencias para poder usarlos también en componentes de cliente
 * (parts.tsx lee la base de datos a través de data.ts); parts.tsx los vuelve a exportar.
 */
type P = { className?: string };
const svg = (kids: React.ReactNode) => ({ className }: P) => <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{kids}</svg>;

/** Casita: Inicio. */
export const IcoHome = svg(<><path d="M3 9.5 12 2.5l9 7V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22v-9h6v9" /></>);
/** Lupa: buscar. */
export const IcoSearch = svg(<><circle cx="11" cy="11" r="7.5" /><path d="m21 21-4.6-4.6" /></>);
/** Flecha al alza (trending-up): Mercado de valores. */
export const IcoTrend = svg(<><path d="M22 7 13.5 15.5l-5-5L2 17" /><path d="M16 7h6v6" /></>);
/** Carrito de la compra: Mercado. */
export const IcoCart = svg(<><circle cx="9" cy="20.5" r="1.3" /><circle cx="19" cy="20.5" r="1.3" /><path d="M1.5 2h3.6l2.6 12.4a2 2 0 0 0 2 1.6h9a2 2 0 0 0 2-1.6L22.2 6.5H6" /></>);
/** Persiana de garaje medio abierta: marco con tejado, lamas arriba y el hueco abajo. Mi garaje. */
export const IcoGarage = svg(<><path d="M2 21V8.6L12 3l10 5.6V21" /><path d="M6 21V10.5h12V21" /><path d="M6 13.2h12M6 15.9h12" /></>);
/** Silueta de persona: menú del usuario. */
export const IcoUser = svg(<><path d="M20 21v-1.5a4.5 4.5 0 0 0-4.5-4.5h-7A4.5 4.5 0 0 0 4 19.5V21" /><circle cx="12" cy="7.5" r="4" /></>);
/** Sol: modo día. */
export const IcoSun = svg(<><circle cx="12" cy="12" r="4.5" /><path d="M12 1.5v2.2M12 20.3v2.2M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M1.5 12h2.2M20.3 12h2.2M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5" /></>);
/** Luna: modo noche. */
export const IcoMoon = svg(<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />);
/** Globo terráqueo: idioma. */
export const IcoGlobe = svg(<><circle cx="12" cy="12" r="9.5" /><path d="M2.5 12h19" /><path d="M12 2.5a14.5 14.5 0 0 1 0 19 14.5 14.5 0 0 1 0-19z" /></>);

/** Bandera del idioma para el selector de la barra: España (sin escudo) para «es» y Reino Unido para «en». */
export function Flag({ locale, className }: { locale: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 60 40" aria-hidden="true" focusable="false" preserveAspectRatio="none">
      {locale === 'en' ? (
        <>
          <rect width="60" height="40" fill="#012169" />
          <path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="8" />
          <path d="M0 0 60 40M60 0 0 40" stroke="#c8102e" strokeWidth="3" />
          <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="13" />
          <path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="7.5" />
        </>
      ) : (
        <>
          <rect width="60" height="40" fill="#aa151b" />
          <rect y="10" width="60" height="20" fill="#f1bf00" />
        </>
      )}
    </svg>
  );
}
/** Bocadillo: contactar con el vendedor (el chat de los tratos). */
export const IcoChat = svg(<path d="M4 5h16v11H9l-5 4z" />);
