import { Escaner } from '@/components/movil/cliente';
import { modoOf, one, type MvSP } from '@/lib/movil';

export const metadata = { title: 'Escanear' };

export default async function MvEscanear({ searchParams }: { searchParams: MvSP }) {
  const sp = await searchParams;
  return <Escaner modo={modoOf(sp.modo)} serie={one(sp.serie) === '1'} />;
}
