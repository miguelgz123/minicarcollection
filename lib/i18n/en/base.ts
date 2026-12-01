// Cabecera, pie, identidad del sitio, etiquetas compartidas y mensajes del sistema en los tratos.
export const BASE: Record<string, string> = {
  'El garaje del coleccionista de coches a escala': 'The garage for die-cast car collectors',
  'Catálogo completo de Hot Wheels, tu colección ordenada en un garaje digital y compraventa entre coleccionistas.':
    'The complete Hot Wheels catalog, your collection organised in a digital garage, and buying and selling between collectors.',
  'Saltar al contenido': 'Skip to content',
  '{name}, inicio': '{name}, home',
  'Buscar coches…': 'Search cars…',
  'Buscar en el catálogo': 'Search the catalog',
  'Mi perfil': 'My profile',
  'Salir': 'Log out',
  'Entrar': 'Log in',
  'Crear garaje': 'Create garage',
  'Secciones': 'Sections',
  'Principal': 'Main',
  'Explorar': 'Explore',
  'Novedades': 'New releases',
  'Mercado': 'Market',
  'Coleccionistas': 'Collectors',
  'Mi garaje': 'My garage',
  'Tratos': 'Deals',
  'Vender un coche': 'Sell a car',
  'Idioma': 'Language',
  'Moneda': 'Currency',
  '{n} mensajes sin leer': '{n} unread messages',
  'Proyecto independiente de coleccionistas. Hot Wheels es una marca de Mattel, Inc.; este sitio no está afiliado ni patrocinado por Mattel. Datos e imágenes de catálogo aportados por la comunidad (Hot Wheels Wiki, CC BY-SA).':
    'An independent project by collectors. Hot Wheels is a trademark of Mattel, Inc.; this site is not affiliated with or sponsored by Mattel. Catalog data and images contributed by the community (Hot Wheels Wiki, CC BY-SA).',

  // Estado y formato de una pieza (se guardan en español en la base de datos)
  'Nuevo': 'New', 'Como nuevo': 'Like new', 'Buen estado': 'Good condition', 'Con uso': 'Played with', 'Para restaurar': 'For restoration',
  'Suelto': 'Loose', 'Blíster': 'Carded',
  // Clases y tipos
  'Coches 1:64': '1:64 cars', 'Monster trucks': 'Monster trucks', 'Otros productos': 'Other products',
  'Super Treasure Hunt': 'Super Treasure Hunt', 'Treasure Hunt': 'Treasure Hunt', 'Red Line Club': 'Red Line Club',
  'Exclusivo': 'Exclusive', 'Redline': 'Redline', 'Premium': 'Premium', 'Vintage': 'Vintage', 'Mainline': 'Mainline',
  // Pasos de un trato
  'Interesado': 'Interested', 'Reservado': 'Reserved', 'Pagado': 'Paid', 'Enviado': 'Shipped', 'Recibido': 'Received',
  'Cancelado': 'Cancelled', 'Rechazado': 'Declined',
  // Mensajes del sistema en la conversación de un trato
  '@{who} quiere este coche.': '@{who} wants this car.',
  '@{who} ha aceptado: el coche queda reservado. Acordad aquí el pago y el envío.': '@{who} accepted: the car is now reserved. Agree on payment and shipping here.',
  '@{who} ha rechazado la solicitud.': '@{who} declined the request.',
  '@{who} indica que ha pagado.': '@{who} says they have paid.',
  '@{who} indica que lo ha enviado.': '@{who} says they have shipped it.',
  '@{who} confirma que lo ha recibido. Trato cerrado: ya podéis valoraros.': '@{who} confirms they received it. Deal closed: you can now rate each other.',
  'El coche se ha vendido a otro comprador.': 'The car was sold to another buyer.',
  '@{who} ha cancelado el trato.': '@{who} cancelled the deal.',
  '@{who} ha cancelado el trato. El coche vuelve a estar a la venta.': '@{who} cancelled the deal. The car is back on sale.',
  '@{who} ha dejado su valoración.': '@{who} left a rating.',
};
