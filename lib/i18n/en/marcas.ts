// Varias marcas de coches en miniatura: fabricante en /descubrir, página /marcas, fichas añadidas a mano
// (/garaje/nuevo) y atribución por wiki en la ficha.
export const MARCAS: Record<string, string> = {
  // Ficha del coche
  'la fuente': 'the source',
  ', licencia {licence}.': ', licence {licence}.',
  'Ficha añadida por un coleccionista; la foto es suya.': 'Entry added by a collector; the photo is theirs.',
  // Texto corregido (revisión, hallazgo 6): la ficha de usuario no lleva foto. Sustituye al anterior en app/coche/[id].
  'Ficha añadida por un coleccionista, sin foto de catálogo.': 'Entry added by a collector, with no catalog photo.',
  'Denunciar esta ficha': 'Report this entry',
  'Fabricante': 'Manufacturer',
  'Escala': 'Scale',
  'Marca del coche': 'Car make',
  // Descubrir
  'Nombre, marca, serie, color, referencia…': 'Name, brand, series, color, reference…',
  'Todos los fabricantes': 'All manufacturers',
  '{name} (en construcción)': '{name} (under construction)',
  'Ver todos los fabricantes': 'See all manufacturers',
  'Marca del coche y año': 'Car make and year',
  'Todas las clases': 'All classes',
  '{name} no tiene un catálogo abierto del que partir: estas fichas las han añadido coleccionistas.': '{name} has no open catalog to start from: these entries were added by collectors.',
  'Catálogo de {name} en construcción.': '{name} catalog under construction.',
  'Añade el tuyo': 'Add yours',
  'Catálogo en construcción: añade el tuyo.': 'Catalog under construction: add yours.',
  'Añadir un {name}': 'Add a {name}',
  // /marcas
  'Fabricantes': 'Manufacturers',
  '{n} marcas de coches en miniatura': '{n} miniature car brands',
  'Fichas de {wiki}, licencia CC BY-SA': 'Entries from {wiki}, CC BY-SA licence',
  'Sin catálogo abierto: lo hacen los coleccionistas': 'No open catalog: collectors build it',
  '{n} fichas': '{n} entries',
  'Catálogo en construcción': 'Catalog under construction',
  '¿Tienes un coche que no está?': 'Have a car that is not listed?',
  'Añádelo a tu garaje con su foto': 'Add it to your garage with its photo',
  'Sugerir una corrección': 'Suggest a correction',
  // /garaje/nuevo
  'Añadir un coche a mano': 'Add a car by hand',
  'Para los coches que no están en el catálogo, sobre todo de marcas sin catálogo abierto. Se crea una ficha con los datos que escribas y el coche entra en tu garaje.':
    'For cars that are not in the catalog, especially from brands with no open catalog. An entry is created with the details you enter and the car goes into your garage.',
  'Nombre del coche': 'Car name',
  'Por ejemplo: Nissan Skyline GT-R R34': 'For example: Nissan Skyline GT-R R34',
  'Referencia del fabricante (opcional)': 'Manufacturer reference (optional)',
  'El código de la caja o del blíster. Si ya está en el catálogo, se usa esa ficha y no se crea otra.':
    'The code on the box or blister. If it is already in the catalog, that entry is used and no new one is created.',
  'Año (opcional)': 'Year (optional)',
  'No lo sé': "I don't know",
  'La foto se queda en tu garaje y solo la ve quien pueda ver tu garaje. La ficha del catálogo va sin foto.':
    'The photo stays in your garage and only people who can see your garage see it. The catalog entry has no photo.',
  'La ficha la verán otros coleccionistas en el catálogo, marcada como añadida por un coleccionista. Escribe solo lo que sepas seguro.':
    'Other collectors will see the entry in the catalog, marked as added by a collector. Only enter what you know for sure.',
  'Añadir y seguir con la venta': 'Add and continue to sell it',
  'Elige el fabricante de la lista.': 'Choose the manufacturer from the list.',
  'Escribe el nombre del coche (de 2 a 120 caracteres).': 'Enter the car name (2 to 120 characters).',
  'La referencia puede tener como mucho 40 caracteres.': 'The reference can be at most 40 characters.',
  'El año no es válido.': 'The year is not valid.',
  'La escala no es válida. Escríbela como 1:64.': 'The scale is not valid. Write it as 1:64.',
  'No se pudo leer la foto. Prueba con otra.': 'The photo could not be read. Try another one.',
  'Has llegado al límite por ahora. Espera un rato y vuelve a probar.': 'You have reached the limit for now. Wait a while and try again.',
  'Has creado muchas fichas seguidas: como mucho 10 por hora y 30 al día. Vuelve a probar más tarde.':
    'You have created many entries in a row: at most 10 per hour and 30 per day. Try again later.',
  'Ya hay una ficha de {marca} con ese nombre y año:': 'There is already a {marca} entry with that name and year:',
  'Añádelo a tu garaje desde su ficha. Si es otro coche, escribe su referencia y se creará una ficha nueva.':
    'Add it to your garage from its entry. If it is a different car, enter its reference and a new entry will be created.',
  // Moderación (/denunciar y /admin/denuncias)
  'Ficha de catálogo': 'Catalog entry',
  'Ficha retirada': 'Entry removed',
  'Ficha denunciada': 'Reported entry',
  'La ficha ya no existe o ya no es de este usuario.': 'The entry no longer exists or no longer belongs to this user.',
  'Retirar la ficha': 'Remove the entry',
  'Si nadie más la usa, la ficha desaparece; si está en otros garajes o en anuncios, queda vacía como «Ficha retirada» y sale del buscador.':
    'If nobody else uses it, the entry disappears; if it is in other garages or listings, it is emptied as "Entry removed" and taken out of search.',
  // Garaje, vender y sugerir
  'Añadir a mano': 'Add by hand',
  '¿Es de una marca sin catálogo o no lo encuentras?': 'Is it from a brand with no catalog, or can you not find it?',
  'Añádelo a mano': 'Add it by hand',
  'No lo sé o no está en la lista': "I don't know or it is not listed",
  'Si ya lo tienes, puedes': 'If you already have it, you can',
  'añadirlo a mano a tu garaje': 'add it to your garage by hand',
  'y su ficha entra en el catálogo al momento.': 'and its entry goes into the catalog straight away.',
};
