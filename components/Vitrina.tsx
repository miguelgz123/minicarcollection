import Link from 'next/link';
import type { ReactNode } from 'react';
import { CarImage } from '@/components/CarImage';
import { TierBadge } from '@/components/ui';
import { TIER_LABEL } from '@/lib/format';

/** De más a menos codiciado. */
export const TIER_ORDER = ['sth', 'rlc', 'convention', 'redline', 'th', 'premium', 'vintage', 'mainline'].filter((k) => k in TIER_LABEL);

type Piece = { id: string; name: string; casting?: string | null; year: number | null; color: string | null; image_url: string | null; tier: string };

/** Las piezas más codiciadas de una colección, sin repetir modelo y con foto. */
export function best<T extends Piece>(items: T[], n = 4): T[] {
  const seen = new Set<string>();
  return items.filter((i) => i.image_url).sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier))
    .filter((i) => { const k = i.casting ?? i.name; return !seen.has(k) && !!seen.add(k); }).slice(0, n);
}

/** Cabecera de un garaje o de un perfil: quién es y, al lado, sus mejores coches en una balda iluminada. */
export function Vitrina({ children, label, cars }: { children: ReactNode; label: string; cars: (Piece & { href: string })[] }) {
  return (
    <section className={cars.length ? 'va' : 'va solo'}>
      <div className="va-id">{children}</div>
      {cars.length > 0 && (
        <ul className="va-cars" aria-label={label}>
          {cars.map((c) => (
            <li key={c.href}>
              <Link href={c.href}>
                <span className="va-img"><CarImage src={c.image_url} alt="" color={c.color} width={520} eager /></span>
                <b>{c.name}</b><small>{c.year ?? ' '}</small>
                <TierBadge tier={c.tier} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
