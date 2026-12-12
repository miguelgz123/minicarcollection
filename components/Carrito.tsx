'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toggleCart } from '@/app/carrito-actions';
import { useI18n } from './i18n';
import { IcoCart } from './estilos/iconos';
import { cartWhy } from '@/lib/carrito-why';

/**
 * «Añadir al carrito» / «En el carrito» de un anuncio. `compact` es el icono de las tarjetas (nombre accesible con el
 * coche y el precio); sin `compact`, un botón con texto para la página del anuncio. Sin sesión lleva a entrar y vuelve.
 */
export function CartButton({ listing, name, on = false, compact, cheapest }: { listing: number; name: string; on?: boolean; compact?: boolean; cheapest?: boolean }) {
  const [inCart, setIn] = useState(on);
  const [msg, setMsg] = useState('');
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const router = useRouter();
  const toggle = () =>
    start(async () => {
      const r = await toggleCart(listing, !inCart);
      if (r.login) {
        router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
        return;
      }
      setMsg(r.ok ? '' : cartWhy(t, r.why));
      if (r.ok) setIn(r.in);
      // El contador de la barra se lee en el servidor.
      router.refresh();
    });
  const label = inCart
    ? t('Quitar {name} del carrito', { name })
    : cheapest ? t('Añadir al carrito el anuncio más barato de {name}', { name }) : t('Añadir {name} al carrito', { name });
  return (
    <>
      <button type="button" onClick={toggle} disabled={pending}
        className={compact ? `cart-ico${inCart ? ' on' : ''}` : `btn ghost cart-btn${inCart ? ' on' : ''}`}
        aria-label={compact ? label : undefined} title={compact ? label : inCart ? t('Pulsa para quitarlo') : undefined}>
        <IcoCart />
        {!compact && <span>{inCart ? t('En el carrito · quitar') : t('Añadir al carrito')}</span>}
      </button>
      {msg && <span className="cart-msg" role="status">{msg}</span>}
    </>
  );
}
