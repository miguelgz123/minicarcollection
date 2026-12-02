import { SITE } from './site';
import type { Locale } from './i18n/core';

// BORRADOR. Estos textos son una base razonable para una web de compraventa entre particulares sin pagos,
// pero no sustituyen la revisión de un abogado, y no valen hasta rellenar los datos del titular.
// Todo lo que el titular debe completar está aquí, en LEGAL; lo que falte se muestra como «[PENDIENTE: …]».
export const LEGAL = {
  owner: '',        // Nombre y apellidos o razón social del titular
  taxId: '',        // NIF / CIF
  address: '',      // Domicilio
  email: '',        // Correo de contacto (también punto de contacto para autoridades y usuarios)
  country: 'España',
  minAge: 18,
  updated: '2026-12-01',
};
const or = (v: string, what: string) => v || `[PENDIENTE: ${what}]`;
export const legalReady = () => !!(LEGAL.owner && LEGAL.taxId && LEGAL.address && LEGAL.email);
export const contactEmail = () => or(LEGAL.email, 'correo de contacto');

export const LEGAL_DOCS = ['aviso-legal', 'terminos', 'privacidad', 'cookies'] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];
type Section = { h: string; p: string[] };
type Doc = { title: string; intro: string; sections: Section[] };

export const LEGAL_TITLES: Record<LegalDoc, Record<Locale, string>> = {
  'aviso-legal': { es: 'Aviso legal', en: 'Legal notice' },
  terminos: { es: 'Condiciones de uso', en: 'Terms of use' },
  privacidad: { es: 'Política de privacidad', en: 'Privacy policy' },
  cookies: { es: 'Cookies', en: 'Cookies' },
};

export function legalDoc(doc: LegalDoc, locale: Locale): Doc {
  const S = SITE.name;
  const owner = or(LEGAL.owner, locale === 'es' ? 'titular' : 'owner');
  const taxId = or(LEGAL.taxId, 'NIF');
  const address = or(LEGAL.address, locale === 'es' ? 'domicilio' : 'address');
  const email = or(LEGAL.email, locale === 'es' ? 'correo de contacto' : 'contact email');
  const age = LEGAL.minAge;
  const title = LEGAL_TITLES[doc][locale];

  if (locale === 'en') {
    if (doc === 'aviso-legal') return { title, intro: `Who is behind ${S} and how to reach us.`, sections: [
      { h: 'Owner of the site', p: [`${S} is operated by ${owner}, tax ID ${taxId}, with address at ${address}.`, `Contact: ${email}. This address is also the single point of contact for users and for authorities under the EU Digital Services Act. You can write to us in Spanish or English.`] },
      { h: 'What the site is', p: [`${S} is a catalog of die-cast cars, a tool for keeping track of your own collection, and a place where collectors can list cars and reach agreements with each other.`, `${S} is not a party to any sale. We do not sell, buy, charge, hold money or ship anything. Each sale is a contract between the two users involved.`] },
      { h: 'Trademarks and independence', p: [`Hot Wheels is a trademark of Mattel, Inc. ${S} is an independent project made by collectors and is not affiliated with, sponsored or endorsed by Mattel. Car names and brands are used only to identify the products.`] },
      { h: 'Catalog content', p: ['Catalog data and images come from the community-maintained Hot Wheels Wiki and are used under the Creative Commons Attribution-ShareAlike (CC BY-SA) license, with a link to the source on each car page.', `If you hold rights over any content shown here and believe it should not be, write to ${email} or use the "Report" link and we will review it promptly.`] },
      { h: 'Links to eBay', p: ['Car pages may include a link to search for that car on eBay. It is an external link: we do not show eBay listings or prices, and anything you buy there is between you and eBay or its sellers. When the link is part of the eBay Partner Network affiliate program, it is marked as such next to it, and we may earn a commission on purchases made after clicking, at no cost to you.'] },
      { h: 'Liability', p: ['We work to keep the catalog accurate, but it is compiled from community sources and may contain errors. Prices shown are only those of real listings and completed deals on the site; they are not valuations.', 'We are not responsible for content published by users, although we act on it when we are notified that it is unlawful or breaks the terms of use.'] },
      { h: 'Governing law', p: [`This site is governed by the law of ${LEGAL.country === 'España' ? 'Spain' : LEGAL.country}. Consumers keep the protection of the mandatory rules of their country of residence.`] },
    ] };
    if (doc === 'terminos') return { title, intro: `The rules for using ${S}. By creating an account you accept them.`, sections: [
      { h: '1. Who can use it', p: [`You must be at least ${age} years old to create an account. One account per person. You are responsible for keeping your password safe and for what is done with your account.`, 'Email is optional and used only for the alerts you turn on. Passwords cannot be recovered by email yet: if you lose yours we cannot recover the account for you.'] },
      { h: '2. Your garage and your profile', p: ['Your profile (username, city if you give it, your description, what you sell and your ratings) is public. Your collection is private unless you make your garage public. What you paid and your notes are never shown to others.'] },
      { h: '3. Listings', p: ['You may only list cars you actually own and can deliver. The description, condition and photo must match the real item. Counterfeits, reproductions sold as originals, restored or customised cars not declared as such, and anything illegal are forbidden.', 'Prices are entered in euros. Amounts shown in other currencies are approximate conversions for reference.'] },
      { h: '4. Deals between users', p: [`When a buyer presses "I want it", a conversation opens with the seller and the site keeps track of the steps (reserved, paid, shipped, received). Payment and shipping are agreed and carried out by the two users, outside ${S}.`, `${S} does not take part in the sale, does not collect or hold money, does not verify identities and cannot guarantee that a deal will be completed. Use payment methods with buyer protection and tracked shipping. We charge no commission at this stage.`, 'If you sell regularly as a business, you must say so and comply with consumer law (information duties, right of withdrawal, warranty) and with your tax obligations.'] },
      { h: '5. Ratings and messages', p: ['Ratings can only be left after a completed deal and must reflect your real experience. Insults, threats, harassment, spam, and asking for or publishing other people\'s personal data are not allowed in messages, ratings or profiles.'] },
      { h: '6. Content you upload', p: [`You keep the rights to your photos and texts. You give ${S} a free, non-exclusive licence to display them on the site for as long as they are published. Only upload photos you took yourself or have permission to use.`] },
      { h: '7. Reports and moderation', p: ['Anyone can report a listing, a profile or a deal with the "Report" link. We review reports and may dismiss them, remove the content or suspend the account. When we remove something or suspend an account we tell the affected user why.', `If you disagree with a decision, write to ${email} within six months explaining why and a person will review it. You can also turn to a certified out-of-court dispute settlement body or to the courts.`] },
      { h: '8. Closing your account', p: ['You can delete your account at any time from "My account", provided you have no deal in progress. We may suspend or close accounts that seriously or repeatedly break these terms.'] },
      { h: '9. Liability', p: [`The service is provided as is and free of charge. To the extent the law allows, ${S} is not liable for the conduct of users or for losses arising from deals between them. Nothing here limits the rights that consumer law gives you.`] },
      { h: '10. Changes and governing law', p: ['If we change these terms in a relevant way we will announce it on the site before the change takes effect.', `These terms are governed by the law of ${LEGAL.country === 'España' ? 'Spain' : LEGAL.country}, without prejudice to the mandatory consumer rules of your country of residence.`] },
    ] };
    if (doc === 'privacidad') return { title, intro: 'What data we keep, what for, and how to control it.', sections: [
      { h: 'Controller', p: [`${owner}, tax ID ${taxId}, ${address}. Contact for privacy matters: ${email}.`] },
      { h: 'What we keep', p: ['Account: username, password (stored only as an irreversible hash) and, if you give them, your city and your description. We do not ask for your real name or phone number. Email is optional: if you add one, we use it only to send the alerts you turn on (a car on your wishlist is listed; news in a deal) and you can remove it at any time.', 'Activity: the cars in your garage and wishlist, your photos, your listings, the deals you take part in with their messages, and the ratings you give and receive.', 'Technical: a session cookie while you are logged in, your language and currency choice, and the server logs needed to keep the site secure.'] },
      { h: 'What we use it for and on what basis', p: ['To provide the service you signed up for (performance of the contract): your garage, your listings, deals and messages. Email alerts are sent only with your consent, which you can withdraw from any email or from "My account".', 'To keep the site safe, handle reports and prevent fraud (legitimate interest and legal obligations under the Digital Services Act).', 'We do not use your data for advertising, we do not build advertising profiles and we do not sell data to anyone.'] },
      { h: 'Who sees it', p: ['Other users see your public profile, your listings, your ratings and, if you choose, your garage. The other party in a deal sees the messages of that deal.', 'Our hosting provider and, if you turn on alerts, our email delivery provider process the data on our behalf. We only hand data to authorities when the law requires it. [PENDING: name and country of the hosting provider and, if outside the EEA, the transfer safeguard.]'] },
      { h: 'How long', p: ['While your account exists. When you delete it we erase your garage, wishlist, photos, active listings and profile details. Completed sales, the messages of your deals and the ratings you gave stay, attributed to a deleted user, because the other party needs them and they feed the price history.', 'Reports and moderation decisions are kept for up to three years.'] },
      { h: 'Your rights', p: [`You can access, correct, delete, restrict or object to the processing of your data, and get a copy of it. From "My account" you can download your data and delete your account yourself; for anything else write to ${email}.`, 'You can also lodge a complaint with your data protection authority (in Spain, the Agencia Española de Protección de Datos, www.aepd.es).'] },
      { h: 'Minors', p: [`The site is for people aged ${age} or over. We delete accounts we learn belong to minors.`] },
    ] };
    return { title, intro: 'Only the cookies needed for the site to work. No advertising, no tracking.', sections: [
      { h: 'Cookies we use', p: ['Session (g164_sid): keeps you logged in. Lasts up to 60 days or until you log out.', 'Language (lang) and currency (cur): remember your choice. Last one year.', 'Day or night mode (modo): remembers your choice if you change it by hand. Lasts one year.'] },
      { h: 'No consent banner', p: ['These cookies are strictly necessary to provide what you ask for, so the law does not require asking for consent. We use no analytics, advertising or third-party tracking cookies. If that ever changes, we will ask first.'] },
      { h: 'Local storage', p: ['To remove photo backgrounds on your device, your browser stores the processed images locally. They are not sent to us unless you save a photo.'] },
      { h: 'How to delete them', p: ['You can delete or block cookies in your browser settings. Without the session cookie you will not be able to log in.'] },
    ] };
  }

  if (doc === 'aviso-legal') return { title, intro: `Quién está detrás de ${S} y cómo contactar.`, sections: [
    { h: 'Titular del sitio', p: [`${S} es un sitio de ${owner}, con NIF ${taxId} y domicilio en ${address}.`, `Contacto: ${email}. Esta dirección es también el punto de contacto único para usuarios y autoridades conforme al Reglamento de Servicios Digitales de la UE. Puedes escribirnos en español o en inglés.`] },
    { h: 'Qué es el sitio', p: [`${S} es un catálogo de coches a escala, una herramienta para llevar tu propia colección y un lugar donde los coleccionistas anuncian coches y llegan a acuerdos entre ellos.`, `${S} no es parte en ninguna compraventa. No vendemos, no compramos, no cobramos, no custodiamos dinero ni enviamos nada. Cada venta es un contrato entre los dos usuarios que intervienen.`] },
    { h: 'Marcas e independencia', p: [`Hot Wheels es una marca de Mattel, Inc. ${S} es un proyecto independiente hecho por coleccionistas, sin afiliación, patrocinio ni respaldo de Mattel. Los nombres y marcas de los coches se usan solo para identificar los productos.`] },
    { h: 'Contenido del catálogo', p: ['Los datos y las imágenes del catálogo proceden de la Hot Wheels Wiki, mantenida por la comunidad, y se usan bajo la licencia Creative Commons Atribución-CompartirIgual (CC BY-SA), con enlace a la fuente en la ficha de cada coche.', `Si eres titular de derechos sobre algún contenido mostrado aquí y crees que no debería estar, escribe a ${email} o usa el enlace «Denunciar» y lo revisaremos con rapidez.`] },
    { h: 'Enlaces a eBay', p: ['Las fichas pueden incluir un enlace para buscar ese coche en eBay. Es un enlace externo: no mostramos anuncios ni precios de eBay, y lo que compres allí es cosa tuya con eBay o sus vendedores. Cuando el enlace forma parte del programa de afiliados eBay Partner Network, se indica junto a él, y podemos recibir una comisión por las compras hechas tras el clic, sin coste para ti.'] },
    { h: 'Responsabilidad', p: ['Procuramos que el catálogo sea exacto, pero se elabora con fuentes de la comunidad y puede contener errores. Los precios que se muestran son solo los de anuncios reales y tratos cerrados en el sitio; no son tasaciones.', 'No respondemos del contenido que publican los usuarios, aunque actuamos sobre él cuando se nos avisa de que es ilícito o incumple las condiciones de uso.'] },
    { h: 'Ley aplicable', p: [`Este sitio se rige por la ley de ${LEGAL.country}. Los consumidores conservan la protección de las normas imperativas de su país de residencia.`] },
  ] };
  if (doc === 'terminos') return { title, intro: `Las reglas para usar ${S}. Al crear una cuenta las aceptas.`, sections: [
    { h: '1. Quién puede usarlo', p: [`Debes tener al menos ${age} años para crear una cuenta. Una cuenta por persona. Eres responsable de custodiar tu contraseña y de lo que se haga con tu cuenta.`, 'El correo es opcional y solo se usa para los avisos que actives. Todavía no se puede recuperar la contraseña por correo: si la pierdes no podemos recuperarte la cuenta.'] },
    { h: '2. Tu garaje y tu perfil', p: ['Tu perfil (nombre de usuario, ciudad si la indicas, tu descripción, lo que vendes y tus valoraciones) es público. Tu colección es privada salvo que hagas público tu garaje. Lo que pagaste y tus notas nunca se muestran a otros.'] },
    { h: '3. Anuncios', p: ['Solo puedes anunciar coches que tengas realmente y puedas entregar. La descripción, el estado y la foto deben corresponder a la pieza real. Están prohibidas las falsificaciones, las reproducciones vendidas como originales, los coches restaurados o personalizados que no se declaren como tales y cualquier cosa ilegal.', 'Los precios se introducen en euros. Los importes mostrados en otras monedas son conversiones aproximadas, solo orientativas.'] },
    { h: '4. Tratos entre usuarios', p: [`Cuando un comprador pulsa «Lo quiero» se abre una conversación con el vendedor y el sitio lleva la cuenta de los pasos (reservado, pagado, enviado, recibido). El pago y el envío los acuerdan y realizan los dos usuarios, fuera de ${S}.`, `${S} no interviene en la compraventa, no cobra ni custodia dinero, no verifica identidades y no puede garantizar que un trato llegue a buen fin. Usa medios de pago con protección al comprador y envíos con seguimiento. En esta fase no cobramos ninguna comisión.`, 'Si vendes de forma habitual como actividad económica, debes indicarlo y cumplir la normativa de consumo (deberes de información, desistimiento, garantía) y tus obligaciones fiscales.'] },
    { h: '5. Valoraciones y mensajes', p: ['Las valoraciones solo se pueden dejar tras un trato terminado y deben reflejar tu experiencia real. En mensajes, valoraciones y perfiles no se permiten insultos, amenazas, acoso, spam, ni pedir o publicar datos personales de otras personas.'] },
    { h: '6. Contenido que subes', p: [`Conservas los derechos sobre tus fotos y textos. Concedes a ${S} una licencia gratuita y no exclusiva para mostrarlos en el sitio mientras estén publicados. Sube solo fotos hechas por ti o que tengas permiso para usar.`] },
    { h: '7. Denuncias y moderación', p: ['Cualquiera puede denunciar un anuncio, un perfil o un trato con el enlace «Denunciar». Revisamos las denuncias y podemos desestimarlas, retirar el contenido o suspender la cuenta. Cuando retiramos algo o suspendemos una cuenta, comunicamos el motivo al usuario afectado.', `Si no estás de acuerdo con una decisión, escribe a ${email} en un plazo de seis meses explicando por qué y la revisará una persona. También puedes acudir a un órgano de resolución extrajudicial de litigios certificado o a los tribunales.`] },
    { h: '8. Cierre de la cuenta', p: ['Puedes borrar tu cuenta en cualquier momento desde «Mi cuenta», siempre que no tengas ningún trato en curso. Podemos suspender o cerrar las cuentas que incumplan estas condiciones de forma grave o reiterada.'] },
    { h: '9. Responsabilidad', p: [`El servicio se presta tal cual y de forma gratuita. En la medida que la ley lo permite, ${S} no responde de la conducta de los usuarios ni de los perjuicios derivados de los tratos entre ellos. Nada de lo anterior limita los derechos que te reconoce la normativa de consumo.`] },
    { h: '10. Cambios y ley aplicable', p: ['Si cambiamos estas condiciones de forma relevante lo anunciaremos en el sitio antes de que el cambio entre en vigor.', `Estas condiciones se rigen por la ley de ${LEGAL.country}, sin perjuicio de las normas imperativas de consumo de tu país de residencia.`] },
  ] };
  if (doc === 'privacidad') return { title, intro: 'Qué datos guardamos, para qué y cómo controlarlos.', sections: [
    { h: 'Responsable', p: [`${owner}, NIF ${taxId}, ${address}. Contacto para privacidad: ${email}.`] },
    { h: 'Qué guardamos', p: ['Cuenta: nombre de usuario, contraseña (solo como resumen irreversible) y, si los indicas, tu ciudad y tu descripción. No pedimos nombre real ni teléfono. El correo es opcional: si lo añades, lo usamos solo para enviarte los avisos que actives (se pone a la venta un coche de tu lista de deseos; novedades en un trato) y puedes borrarlo cuando quieras.', 'Actividad: los coches de tu garaje y de tu lista de deseos, tus fotos, tus anuncios, los tratos en los que participas con sus mensajes, y las valoraciones que das y recibes.', 'Técnicos: una cookie de sesión mientras estás dentro, tu elección de idioma y moneda, y los registros del servidor necesarios para la seguridad del sitio.'] },
    { h: 'Para qué y con qué base', p: ['Para prestarte el servicio en el que te has registrado (ejecución del contrato): tu garaje, tus anuncios, los tratos y los mensajes. Los avisos por correo se envían solo con tu consentimiento, que puedes retirar desde cualquier correo o desde «Mi cuenta».', 'Para mantener el sitio seguro, atender denuncias y prevenir el fraude (interés legítimo y obligaciones legales del Reglamento de Servicios Digitales).', 'No usamos tus datos para publicidad, no elaboramos perfiles publicitarios y no vendemos datos a nadie.'] },
    { h: 'Quién los ve', p: ['Los demás usuarios ven tu perfil público, tus anuncios, tus valoraciones y, si tú quieres, tu garaje. La otra parte de un trato ve los mensajes de ese trato.', 'Nuestro proveedor de alojamiento y, si activas los avisos, nuestro proveedor de envío de correo tratan los datos por cuenta nuestra. Solo entregamos datos a autoridades cuando la ley lo exige. [PENDIENTE: nombre y país del proveedor de alojamiento y, si está fuera del EEE, la garantía de la transferencia.]'] },
    { h: 'Cuánto tiempo', p: ['Mientras exista tu cuenta. Al borrarla eliminamos tu garaje, tu lista de deseos, tus fotos, tus anuncios activos y los datos de tu perfil. Las ventas cerradas, los mensajes de tus tratos y las valoraciones que diste se conservan, atribuidos a un usuario eliminado, porque la otra parte los necesita y alimentan el historial de precios.', 'Las denuncias y las decisiones de moderación se conservan hasta tres años.'] },
    { h: 'Tus derechos', p: [`Puedes acceder a tus datos, rectificarlos, suprimirlos, limitar u oponerte a su tratamiento y obtener una copia. Desde «Mi cuenta» puedes descargar tus datos y borrar tu cuenta tú mismo; para lo demás escribe a ${email}.`, 'También puedes reclamar ante la autoridad de protección de datos (en España, la Agencia Española de Protección de Datos, www.aepd.es).'] },
    { h: 'Menores', p: [`El sitio es para mayores de ${age} años. Eliminamos las cuentas que sepamos que pertenecen a menores.`] },
  ] };
  return { title, intro: 'Solo las cookies necesarias para que el sitio funcione. Sin publicidad ni seguimiento.', sections: [
    { h: 'Cookies que usamos', p: ['Sesión (g164_sid): te mantiene dentro de tu cuenta. Dura hasta 60 días o hasta que salgas.', 'Idioma (lang) y moneda (cur): recuerdan tu elección. Duran un año.', 'Modo día o noche (modo): recuerda tu elección si la cambias a mano. Dura un año.'] },
    { h: 'Sin aviso de consentimiento', p: ['Estas cookies son estrictamente necesarias para darte lo que pides, así que la ley no exige pedir consentimiento. No usamos cookies de analítica, de publicidad ni de seguimiento de terceros. Si eso cambia alguna vez, te lo preguntaremos antes.'] },
    { h: 'Almacenamiento local', p: ['Para quitar el fondo de las fotos en tu dispositivo, tu navegador guarda en local las imágenes ya procesadas. No se nos envían salvo que guardes una foto.'] },
    { h: 'Cómo borrarlas', p: ['Puedes borrar o bloquear las cookies en los ajustes de tu navegador. Sin la cookie de sesión no podrás entrar en tu cuenta.'] },
  ] };
}
