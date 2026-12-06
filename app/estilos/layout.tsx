import { notFound } from 'next/navigation';

/** Los diseños de ejemplo son material de trabajo: no existen en producción. */
export default function EstilosLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound();
  return children;
}
