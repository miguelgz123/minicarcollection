import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SubmitButton } from '@/components/client';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { flat, safePath } from '@/lib/safe';
import { contactEmail } from '@/lib/legal';
import { KIND_NAME, REPORT_KINDS, REPORT_REASONS, reportTarget, type ReportKind } from '@/lib/moderation';
import { report } from '@/app/account-actions';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Denunciar') };
}

export default async function Denunciar({ searchParams }: { searchParams: Promise<{ tipo?: string; id?: string; ok?: string; error?: string; volver?: string }> }) {
  const sp = flat(await searchParams);
  const { t } = await i18n();
  if (sp.ok) {
    const back = safePath(sp.volver);
    return (
      <div className="auth panel">
        <h1>{t('Denuncia recibida')}</h1>
        <p>{t('Gracias. La revisará una persona y, si procede, retiraremos el contenido o suspenderemos la cuenta.')}</p>
        <p className="muted small">{t('Si dejaste un contacto, te diremos qué hemos decidido.')}</p>
        <p><Link href={back} className="btn">{t('Volver')}</Link></p>
      </div>
    );
  }
  const kind = sp.tipo as ReportKind;
  const id = Number(sp.id);
  const user = await currentUser();
  const target = REPORT_KINDS.includes(kind) ? reportTarget(kind, id, user?.id) : undefined;
  if (!target) notFound();
  return (
    <div className="auth panel wide">
      <h1>{t('Denunciar')}</h1>
      <p className="muted">{t(KIND_NAME[kind])}: <strong>{target.label}</strong></p>
      {sp.error && (
        <p className="flash err" role="alert">
          {sp.error === 'limite' ? t('Tienes demasiadas denuncias pendientes de revisar. Espera a que se resuelvan.') : t('Elige un motivo, explica qué ocurre (al menos 10 caracteres) y marca la casilla.')}
        </p>
      )}
      <form action={report} className="form-col">
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="target" value={id} />
        <label>{t('Motivo')}
          <select name="reason" required defaultValue="">
            <option value="" disabled>{t('Elige un motivo')}</option>
            {REPORT_REASONS.map((r) => <option key={r} value={r}>{t(r)}</option>)}
          </select>
        </label>
        <label>{t('Qué ocurre')}
          <textarea name="details" rows={5} required minLength={10} maxLength={2000} placeholder={t('Explica con detalle por qué crees que incumple las normas o la ley.')} />
        </label>
        {!user && (
          <label>{t('Correo de contacto (opcional)')}
            <input name="contact" type="email" maxLength={120} autoComplete="email" />
            <span className="small">{t('Solo para avisarte de la decisión. No se muestra a nadie más.')}</span>
          </label>
        )}
        <label className="check"><input type="checkbox" name="truth" value="1" required /> {t('Lo que cuento es cierto, hasta donde sé.')}</label>
        <div className="row">
          <SubmitButton pendingText={t('Enviando…')}>{t('Enviar denuncia')}</SubmitButton>
          <Link href={target.back} className="btn ghost">{t('Cancelar')}</Link>
        </div>
        <p className="muted small">{t('También puedes escribir a {email}.', { email: contactEmail() })} <Link href="/legal/terminos">{t('Cómo moderamos')}</Link></p>
      </form>
    </div>
  );
}
