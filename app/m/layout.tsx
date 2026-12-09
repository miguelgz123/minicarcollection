import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '../estilos/movil.css';
import { currentUser } from '@/lib/auth';
import { unreadCount } from '@/lib/deals';
import { MvNav } from '@/components/movil/Nav';

// Prototipo de la app móvil (plan §0, paso 1). Es material de trabajo: en producción no existe,
// salvo en la copia local de pruebas (PRUEBA_LOCAL). La cabecera y el pie de la web se ocultan
// con CSS (movil.css) mientras haya un .mv-app en la página.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function MovilLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production' && !process.env.PRUEBA_LOCAL) notFound();
  const user = await currentUser();
  return (
    <div className="mv-app">
      {children}
      <MvNav unread={user ? unreadCount(user.id) : 0} />
    </div>
  );
}
