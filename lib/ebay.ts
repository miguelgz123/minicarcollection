import type { Locale } from './i18n/core';

// Enlace «Buscar este coche en eBay». No se muestran anuncios ni precios de eBay: solo se lleva al usuario a su
// búsqueda. Si hay campaña de eBay Partner Network (EBAY_CAMPAIGN_ID), el enlace es de afiliado y se avisa junto a él.
//
// `mkrid` es el identificador de rotación de cada mercado. El de ebay.com está en la documentación de eBay;
// el de ebay.es NO está verificado: al darse de alta, generar un enlace con la herramienta de EPN y copiar
// aquí (o en EBAY_MKRID_ES) el valor que salga.
const SITES: Record<Locale, { host: string; mkrid: string }> = {
  es: { host: 'www.ebay.es', mkrid: process.env.EBAY_MKRID_ES ?? '1185-53479-19255-0' },
  en: { host: 'www.ebay.com', mkrid: process.env.EBAY_MKRID_US ?? '711-53200-19255-0' },
};
const campaign = () => (/^\d{10}$/.test(process.env.EBAY_CAMPAIGN_ID ?? '') ? process.env.EBAY_CAMPAIGN_ID! : null);

export const ebayAffiliate = () => !!campaign();

export function ebayUrl(car: { id: string; name: string; year: number | null; maker?: string | null }, locale: Locale) {
  const site = SITES[locale];
  const p = new URLSearchParams({ _nkw: [car.maker || 'Hot Wheels', car.name, car.year ?? ''].filter(Boolean).join(' ') });
  const camp = campaign();
  if (camp) {
    p.set('mkevt', '1');       // clic
    p.set('mkcid', '1');       // canal: eBay Partner Network
    p.set('mkrid', site.mkrid);
    p.set('campid', camp);
    p.set('toolid', '10001');
    p.set('customid', 'ficha'); // de qué parte de la web viene el clic; nunca datos del usuario
  }
  return `https://${site.host}/sch/i.html?${p}`;
}
