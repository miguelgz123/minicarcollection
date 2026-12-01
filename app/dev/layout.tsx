import { notFound } from 'next/navigation';

// Páginas de trabajo (hoja de candidatos de portada, pruebas de 3D): no existen en producción.
export default function DevLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound();
  return children;
}
