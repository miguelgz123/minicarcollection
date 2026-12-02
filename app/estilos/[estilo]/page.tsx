import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { isTema } from '@/lib/estilo';
import { ESTILOS, demoData, type Demo } from '@/components/estilos/data';
import { FONT_VARS } from '@/components/estilos/fonts';
import { Switcher } from '@/components/estilos/parts';
import { Porsche } from '@/components/estilos/temas-a';
import { Koenigsegg, Maserati } from '@/components/estilos/temas-b';

type Props = { params: Promise<{ estilo: string }> };

const VIEW: Record<string, (p: { d: Demo }) => React.ReactNode> = {
  porsche: Porsche, maserati: Maserati, koenigsegg: Koenigsegg,
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { estilo } = await params;
  const e = ESTILOS.find((x) => x.slug === estilo);
  return { title: e ? `Ejemplo de portada: ${e.name}` : 'Ejemplos de portada', robots: { index: false } };
}

// Ejemplos de portada, cada uno con el lenguaje visual de la web de una marca. Solo para elegir dirección.
export default async function EstiloPage({ params }: Props) {
  const { estilo } = await params;
  // Los estilos desarrollados visten toda la web: se activan y se ven desde la portada.
  if (isTema(estilo)) redirect(`/estilos/usar?e=${estilo}`);
  const e = ESTILOS.find((x) => x.slug === estilo);
  const View = VIEW[estilo];
  if (!e || !View) notFound();
  const d = await demoData(e.first);
  return (
    <div className={`estilo e-solo ${FONT_VARS[e.slug]}`}>
      <View d={d} />
      <Switcher slug={e.slug} />
    </div>
  );
}
