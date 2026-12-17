import Link from 'next/link';
import { i18n } from '@/lib/i18n';
import type { paymentMode } from '@/lib/orders.mjs';

export async function Availability({mode,ready}:{mode:ReturnType<typeof paymentMode>;ready:boolean}) {
  const {t}=await i18n();
  if (mode==='live' && ready) return null;
  return <p className="mc-notice" role="note">{mode==='disabled'
    ? t('Las ventas están en pausa hasta que se activen los cobros.')
    : !ready ? <Link href="/cuenta#vendedor">{t('Conecta tu cuenta de cobro para empezar a vender')} →</Link>
    : mode==='sandbox' ? t('Simulación local. No se mueve dinero.')
    : t('Stripe en modo de prueba. Utiliza solo tarjetas de prueba.')}</p>;
}
