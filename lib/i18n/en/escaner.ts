// App móvil de verdad: escáner (código del cartón y foto) y avisos al teléfono.
export const ESCANER: Record<string, string> = {
  // portada y bienvenida de la app
  'Versión de pruebas: el escáner ya lee el código del cartón y reconoce coches sueltos por foto. Los coches y precios que ves son los reales de la web.': 'Test version: the scanner already reads the code on the card and recognises loose cars from a photo. The cars and prices you see are the real ones from the website.',
  // resultado del escáner
  'Estos coches llevan el código {code} en el catálogo.': 'These cars carry the code {code} in the catalogue.',
  'Por la foto parece: {ve}. Estos son los más parecidos del catálogo.': 'From the photo it looks like: {ve}. These are the closest matches in the catalogue.',
  'Estos son los coches del catálogo que más se parecen a tu foto.': 'These are the cars in the catalogue that look most like your photo.',
  'Si es una caja Silver Series, el código de delante es el del surtido, no el del coche: haz la foto de la parte de atrás.': 'If it\'s a Silver Series box, the code on the front belongs to the assortment, not the car: take the photo of the back.',
  // mapa de pantallas
  '5 coches reales de muestra (sin foto ni código)': '5 real sample cars (no photo or code)',
  'Todas las pantallas de la app. Los coches, anuncios y tratos son los de la web.': 'Every screen in the app. The cars, listings and deals are the ones from the website.',
  // avisos al teléfono
  'Mensajes de tus tratos': 'Messages from your deals',
  '@{from} ha escrito o ha dado un paso en vuestro trato.': '@{from} wrote or moved your deal forward.',
  '@{from} te ha escrito.': '@{from} sent you a message.',
  // cámara
  'El reconocimiento por foto aún no está activado en este servidor. Busca el coche a mano.': 'Photo recognition isn\'t switched on on this server yet. Look the car up by hand.',
  'Entra en tu cuenta para reconocer coches por foto.': 'Sign in to recognise cars from a photo.',
  'Has llegado a las fotos de hoy. Mañana podrás seguir; mientras, búscalo a mano.': 'You\'ve used today\'s photos. You can carry on tomorrow; meanwhile, look it up by hand.',
  'Has llegado a las fotos de este mes. Mientras, búscalo a mano.': 'You\'ve used this month\'s photos. Meanwhile, look it up by hand.',
  'Hoy se han reconocido muchas fotos y hemos parado hasta mañana. Búscalo a mano.': 'Lots of photos have been recognised today and we\'ve paused until tomorrow. Look it up by hand.',
  'No hemos podido leer esa foto. Prueba con otra.': 'We couldn\'t read that photo. Try another one.',
  'El reconocimiento está ocupado. Prueba otra vez en un momento.': 'Recognition is busy. Try again in a moment.',
  'Sin conexión con el servidor. Prueba otra vez.': 'No connection to the server. Try again.',
  'No hemos encontrado ese coche en el catálogo. Búscalo a mano.': 'We couldn\'t find that car in the catalogue. Look it up by hand.',
  'No se ha podido reconocer la foto. Prueba otra vez o búscalo a mano.': 'The photo couldn\'t be recognised. Try again or look it up by hand.',
  'No hemos podido leer el código. Acerca la cámara a la parte de atrás del cartón, con luz, o escríbelo. En las cajas Silver Series vale el código de atrás, no el de delante.': 'We couldn\'t read the code. Bring the camera closer to the back of the card, in good light, or type it in. On Silver Series boxes use the code on the back, not the front.',
  'Buscar a mano': 'Search by hand',
  'Leyendo el código…': 'Reading the code…',
  'Buscando tu coche…': 'Looking for your car…',
  'Enfoca la parte de atrás del cartón: el código se lee en tu teléfono y la foto no sale de él.': 'Point at the back of the card: the code is read on your phone and the photo never leaves it.',
  'Fuera de la app, escribe el código del cartón.': 'Outside the app, type the code from the card.',
  'Mandamos la foto, sin ubicación y reducida, para reconocer el coche. No se guarda.': 'We send the photo, shrunk and without location, to recognise the car. It isn\'t stored.',
};
