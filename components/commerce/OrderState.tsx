import { i18n } from '@/lib/i18n';
import type { Order } from '@/lib/commerce';

export async function OrderState({order:p}:{order:Order}) {
  const {t}=await i18n();
  const status = p.dispute ? t('En disputa') : p.state==='refunded' ? t('Reembolsado') :
    p.refunded ? t('Reembolso parcial') : p.state==='paid'?t('Pagado'):p.state==='ready'?t('Por pagar'):
    p.state==='pending'?t('Pago iniciado'):t('Cancelado');
  return <span className={'mc-status '+(p.dispute ? 'problem' : p.state)}>{status}</span>;
}
