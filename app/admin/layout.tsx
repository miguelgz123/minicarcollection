import { requireAdmin } from '@/lib/admin';
import { i18n } from '@/lib/i18n';
import { openReports } from '@/lib/moderation';
import { openSuggestions } from '@/lib/social';
import { AdminNav } from '@/components/commerce/AdminNav';

export const metadata={robots:{index:false,follow:false}};

export default async function Layout({children}:{children:React.ReactNode}) {
  const user=await requireAdmin();
  const {t}=await i18n();
  const items=[
    ['/admin',t('Resumen')],['/admin?ver=usuarios',t('Usuarios')],
    ['/admin?ver=anuncios',t('Anuncios')],['/admin?ver=pedidos',t('Pedidos')],
    ['/admin?ver=tarifas',t('Tarifas')],['/admin?ver=portada',t('Portada')],['/admin/denuncias',t('Denuncias')+' ('+openReports()+')'],
    ['/admin/sugerencias',t('Catálogo')+' ('+openSuggestions()+')'],['/admin?ver=registro',t('Registro')],
  ];
  return <div className="mcc-commerce mc-admin">
    <div className="mc-between"><strong className="mc-kicker">{t('Administración')}</strong><span className="muted">@{user.username} · ID {user.id}</span></div>
    <AdminNav items={items}/>
    {children}
  </div>;
}
