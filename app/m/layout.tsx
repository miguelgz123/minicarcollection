import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '../estilos/movil.css';
import { currentUser } from '@/lib/auth';
import { unreadCount } from '@/lib/deals';
import { MvNav } from '@/components/movil/Nav';
import { AppNativa } from '@/components/movil/AppNativa';
import { inApp } from '@/lib/app-movil';

// Pantallas de la app móvil (arquitectura §4.6). En producción solo existen dentro de la app (su marca en el
// agente de usuario, ver capacitor.config.ts) o en la copia local de pruebas (PRUEBA_LOCAL): la web normal no
// ofrece el escáner. La cabecera y el pie de la web se ocultan
// con CSS (movil.css) mientras haya un .mv-app en la página.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function MovilLayout({ children }: { children: React.ReactNode }) {
  if (!(await inApp())) notFound();
  const user = await currentUser();
  return (
    <div className="mv-app">
      {children}
      <AppNativa logged={!!user} />
      <MvNav unread={user ? unreadCount(user.id) : 0} />
    </div>
  );
}
