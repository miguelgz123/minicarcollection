import type { Metadata } from 'next';
import Link from 'next/link';
import { ChatList } from '@/components/ChatList';
import { requireUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Chat') };
}

export default async function Tratos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const user = await requireUser('/tratos');
  const { t } = await i18n();
  const { ver } = flat(await searchParams);
  return (
    <div className="ch index">
      <div className="ch-side">
        <header className="ch-head"><h1>{t('Chat')}</h1><Link href="/ventas">{t('Mis anuncios')}</Link></header>
        <ChatList userId={user.id} closed={ver === 'cerrados'} />
      </div>
      <div className="ch-pick">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
        <p><strong>{t('Elige una conversación')}</strong></p>
        <p>{t('Cada trato es la conversación con otro coleccionista sobre un coche, con sus pasos: reservado, pagado, enviado y recibido.')}</p>
      </div>
    </div>
  );
}
