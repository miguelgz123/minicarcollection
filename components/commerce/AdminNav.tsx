'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useI18n } from '@/components/i18n';

export function AdminNav({items}:{items:string[][]}){
  const {t}=useI18n();
  const path=usePathname();
  const view=useSearchParams().get('ver');
  const current=path.startsWith('/admin/pedido/')?'/admin?ver=pedidos':path==='/admin' && view ? path+'?ver='+view : path;
  return <nav className="mc-nav" aria-label={t('Administración')}>{items.map(([href,label])=>
    <Link key={href} href={href} aria-current={href===current?'page':undefined}>{label}</Link>)}</nav>;
}
