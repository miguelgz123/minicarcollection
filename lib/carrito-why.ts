// Texto del motivo por el que un anuncio no se puede apartar ni comprar (códigos de cartBlock, lib/carrito.mjs).
// Fuera de components/Carrito.tsx para poder usarlo también en las páginas del servidor.

type T = (s: string, v?: Record<string, string | number>) => string;

export const cartWhy = (t: T, why?: string | null) =>
  why === 'payments' ? t('El cobro aún no está disponible.') : why === 'mine' ? t('Es tu anuncio.')
    : why === 'full' ? t('El carrito está lleno: caben 50 anuncios.')
      : why === 'rate' ? t('Demasiados cambios seguidos. Espera un rato.')
        : why === 'reserved' ? t('Reservado: hay un trato en curso por este coche.')
          : why === 'blocked' || why === 'hidden' || why === 'tries' ? t('No puedes comprar este anuncio.')
            : t('Este anuncio ya no está a la venta.');
