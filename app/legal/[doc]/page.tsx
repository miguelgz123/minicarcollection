import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { i18n } from '@/lib/i18n';
import { LEGAL, LEGAL_DOCS, LEGAL_TITLES, legalDoc, legalReady, type LegalDoc } from '@/lib/legal';

const isDoc = (v: string): v is LegalDoc => (LEGAL_DOCS as readonly string[]).includes(v);

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  const { locale } = await i18n();
  return { title: isDoc(doc) ? LEGAL_TITLES[doc][locale] : undefined };
}

export default async function Legal({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  if (!isDoc(doc)) notFound();
  const { t, locale, date } = await i18n();
  const d = legalDoc(doc, locale);
  return (
    <article className="legal-doc">
      <nav className="tabs" aria-label={t('Textos legales')}>
        {LEGAL_DOCS.map((k) => (
          <Link key={k} href={`/legal/${k}`} className={k === doc ? 'on' : ''} aria-current={k === doc ? 'page' : undefined}>{LEGAL_TITLES[k][locale]}</Link>
        ))}
      </nav>
      <h1>{d.title}</h1>
      <p className="muted">{d.intro} {t('Última actualización: {date}.', { date: date(`${LEGAL.updated} 00:00:00`) })}</p>
      {!legalReady() && (
        <p className="flash err" role="note">{t('Borrador: faltan los datos del titular. No publicar así.')}</p>
      )}
      {doc==='terminos' && <p><Link href="/planes">{t('Planes y comisiones')} →</Link></p>}
      {d.sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p.map((p, i) => <p key={i}>{p}</p>)}
        </section>
      ))}
    </article>
  );
}
