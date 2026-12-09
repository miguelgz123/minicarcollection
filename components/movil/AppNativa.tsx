'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { arrancarApp } from './nativo';
import { useI18n } from '@/components/i18n';

/** Solo hace algo dentro de la app: enlaces que la abren, toques en los avisos y alta o baja de los avisos. */
export function AppNativa({ logged }: { logged: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const canal = t('Mensajes de tus tratos');
  useEffect(() => { arrancarApp(logged, (p) => router.push(p), canal).catch(() => { /* sin módulo nativo: se sigue como web */ }); }, [logged, router, canal]);
  return null;
}
