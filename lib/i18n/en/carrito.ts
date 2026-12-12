// Carrito y caja del mercado (app/carrito, components/Carrito.tsx, components/CarritoFilas.tsx, lib/carrito-why.ts).
export const CARRITO: Record<string, string> = {
  // Botones de tarjetas, anuncios y ficha
  'Añadir al carrito': 'Add to cart',
  'En el carrito · quitar': 'In your cart · remove',
  'Pulsa para quitarlo': 'Click to remove it',
  'Añadir {name} al carrito': 'Add {name} to cart',
  'Añadir al carrito el anuncio más barato de {name}': 'Add the cheapest listing of {name} to cart',
  'Quitar {name} del carrito': 'Remove {name} from cart',
  'Comprar {name}': 'Buy {name}',
  'Comprar el anuncio más barato de {name}': 'Buy the cheapest listing of {name}',
  'Comprar a @{seller} por {price}': 'Buy from @{seller} for {price}',
  'Contactar con el vendedor': 'Contact the seller',
  'Contactar con el vendedor de {name}': 'Contact the seller of {name}',
  'Contactar con @{seller}': 'Contact @{seller}',
  'Te lo reserva y abre el trato con @{seller}. El pago y el envío se acuerdan allí: la web no cobra.':
    'It reserves the car for you and opens the deal with @{seller}. Payment and shipping are agreed there: the site doesn’t take payments.',
  'Lo pides': 'You order it',
  'Con «Comprar» o desde el carrito queda reservado y se abre el trato. Antes puedes preguntar lo que quieras.':
    'With “Buy” or from your cart it gets reserved and the deal opens. You can ask anything you like first.',
  // Por qué no se puede apartar
  'Es tu anuncio.': 'This is your listing.',
  'El carrito está lleno: caben 50 anuncios.': 'Your cart is full: it holds 50 listings.',
  'Demasiados cambios seguidos. Espera un rato.': 'Too many changes in a row. Wait a while.',
  'No puedes comprar este anuncio.': 'You can’t buy this listing.',
  'Este anuncio ya no está a la venta.': 'This listing is no longer for sale.',
  // Cabecera
  'Carrito': 'Cart',
  'Carrito: {n} anuncios': 'Cart: {n} listings',
  // /carrito
  '{n} anuncio apartado': '{n} listing saved',
  '{n} anuncios apartados': '{n} listings saved',
  'Aquí se guardan los anuncios que apartas en el mercado.': 'The listings you save in the market are kept here.',
  'Tu carrito está vacío.': 'Your cart is empty.',
  'Pulsa el carrito de cualquier anuncio del mercado para apartarlo y comprarlo junto con otros.':
    'Tap the cart on any listing in the market to save it and buy it together with others.',
  'Ninguno de tus anuncios apartados se puede comprar ahora.': 'None of your saved listings can be bought right now.',
  'Ya no disponibles': 'No longer available',
  'No entran en la caja. Si el vendedor cancela una reserva, vuelven a estar a la venta.':
    'They are left out of checkout. If the seller cancels a reservation, they go back on sale.',
  'Resumen': 'Summary',
  'Envío': 'Shipping',
  'A acordar': 'To be agreed',
  'Total': 'Total',
  'Pasar por caja': 'Go to checkout',
  'Seguir comprando': 'Keep shopping',
  'Quitar': 'Remove',
  'Anuncios de @{seller}': 'Listings from @{seller}',
  'Lo acordáis con @{seller} (no incluido)': 'Agreed with @{seller} (not included)',
  'Demostración, sin pago.': 'Demo, no payment.',
  'La web no cobra: al confirmar, cada coche queda reservado para ti y se abre un trato con su vendedor, donde acordáis el pago y el envío.':
    'The site doesn’t take payments: when you confirm, each car is reserved for you and a deal opens with its seller, where you agree on payment and shipping.',
  // /carrito/caja
  'Caja': 'Checkout',
  'Repasa tu pedido y confírmalo.': 'Review your order and confirm it.',
  'Tu pedido': 'Your order',
  'Pago': 'Payment',
  'En el trato, con cada vendedor': 'In the deal, with each seller',
  'Confirmar pedido (sin pago)': 'Confirm order (no payment)',
  'Reservando…': 'Reserving…',
  'Volver al carrito': 'Back to cart',
  'Volver al anuncio': 'Back to the listing',
  'No entran en este pedido': 'Not included in this order',
  'El precio de algún anuncio ha cambiado. Revisa el total y confirma otra vez.': 'The price of a listing has changed. Check the total and confirm again.',
  'Algún anuncio ya no está disponible y no se ha reservado nada. Revisa la lista y confirma otra vez.':
    'A listing is no longer available and nothing has been reserved. Check the list and confirm again.',
  'No hay nada que confirmar.': 'There is nothing to confirm.',
  'Demasiados pedidos seguidos. Espera un rato.': 'Too many orders in a row. Wait a while.',
  'Pedido hecho': 'Order placed',
  'Tienes {n} coche reservado.': 'You have {n} car reserved.',
  'Tienes {n} coches reservados.': 'You have {n} cars reserved.',
  'No hay nada que enseñar aquí.': 'There is nothing to show here.',
  'Ir al trato con @{seller}': 'Go to the deal with @{seller}',
  'Cada vendedor ha recibido un aviso. Si alguno cancela, el coche vuelve al mercado.': 'Each seller has been notified. If one cancels, the car goes back on the market.',
  'Ver todos mis tratos': 'See all my deals',
  // Mensaje del sistema en el trato (lib/deals.ts, SYS.buynow)
  '@{who} lo ha pedido desde la caja: el coche queda reservado para él. Acordad aquí el pago y el envío (la web no cobra).':
    '@{who} ordered it at checkout: the car is reserved for them. Agree on payment and shipping here (the site doesn’t take payments).',
};
