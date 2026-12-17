import { Flash } from '@/components/ui';
import { SellerSettings, ProfilePhoto } from '@/components/commerce/SellerSettings';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ConfirmButton } from '@/components/client';
import { PrefsSwitch } from '@/components/i18n';
import { requireUser } from '@/lib/auth';
import { get } from '@/lib/db';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { LEGAL_DOCS, LEGAL_TITLES, contactEmail } from '@/lib/legal';
import { isAdmin, openReports, paidUnderReview } from '@/lib/moderation';
import { openSuggestions } from '@/lib/social';
import { changePassword, deleteAccount, removeEmail, setEmail, setNotify, setSellerType } from '@/app/account-actions';
import { SubmitButton } from '@/components/client';
import { mailConfigured } from '@/lib/mail';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mi cuenta') };
}

export default async function Cuenta({ searchParams }: { searchParams: Promise<{ error?: string; correo?: string; clave?: string; vende?: string; payment?: string }> }) {
  const user = await requireUser('/cuenta');
  const { error, correo, clave, vende, payment } = flat(await searchParams);
  const me = get<{ email: string | null; email_pending: string | null; notify_wish: number; notify_msgs: number; mod_note: string | null; seller_type: string }>(
    'SELECT mod_note, email, email_pending, notify_wish, notify_msgs, seller_type FROM users WHERE id = ?', user.id)!;
  const MAIL_MSG: Record<string, [string, string]> = {
    enviado: ['ok', 'Te hemos enviado un correo con un enlace para confirmarlo.'], ok: ['ok', 'Correo confirmado: los avisos están activos.'],
    guardado: ['ok', 'Preferencias de avisos guardadas.'], quitado: ['ok', 'Hemos borrado tu correo. No recibirás más avisos.'],
    pass: ['err', 'La contraseña no es correcta.'], mal: ['err', 'Ese correo no parece válido.'], espera: ['err', 'Acabamos de enviarte un correo. Espera un minuto antes de pedir otro.'],
    caducado: ['err', 'Ese enlace de confirmación ya no es válido. Pide uno nuevo.'],
  };
  const { t, tn, locale } = await i18n();
  const busy = get<{ n: number }>(
    `SELECT COUNT(*) n FROM deals WHERE (seller_id = ? OR buyer_id = ?) AND status IN ('accepted','paid','shipped')`, user.id, user.id)!.n;
  const review = paidUnderReview(user.id);
  return (
    <div className="settings">
      <h1>{t('Mi cuenta')}</h1>
      <p className="muted">@{user.username} · ID {user.id} · <Link href="/pedidos">{t('Mis pedidos')}</Link> · <Link href="/planes">{t('Planes y comisiones')}</Link></p>
      {error && !['pass','tratos','revision'].includes(error) && <Flash error={error}/>}
      {me.mod_note && <p className="flash err" role="note">{t('Un moderador ha retirado contenido de tu perfil.')} {t('Motivo: {reason}', { reason: me.mod_note })} {t('Si no estás de acuerdo, escribe a {email}.', { email: contactEmail() })}</p>}
      {isAdmin(user) && (
        <p className="flash ok"><Link href="/admin"><b>{t('Administración')}</b></Link> · <Link href="/admin/denuncias">{t('Moderación')}</Link> · {tn(openReports(), '{n} denuncia pendiente', '{n} denuncias pendientes')} · <Link href="/admin/sugerencias">{t('Avisos del catálogo')}</Link> ({openSuggestions()})</p>
      )}

      <section className="panel" id="perfil">
        <h2>{t('Perfil y garaje')}</h2>
        <ProfilePhoto user={user} saved={payment==='avatar'}/>
        <p className="muted">{t('Tu perfil es público. Tu colección solo se ve si haces público tu garaje.')} {user.public ? t('Tu garaje es público.') : t('Tu garaje es privado.')}</p>
        <p className="row">
          <Link href={`/u/${encodeURIComponent(user.username)}`} className="btn ghost">{t('Ver y editar mi perfil')}</Link>
          <Link href="/garaje" className="btn ghost">{t('Privacidad del garaje')}</Link>
          <Link href="/listas" className="btn ghost">{t('Mis listas')}</Link>
          <Link href="/siguiendo" className="btn ghost">{t('Siguiendo')}</Link>
        </p>
      </section>

      <SellerSettings user={user} payment={payment} verified={!!me.email} />
      <section className="panel" id="vendo">
        <h2>{t('Cómo vendes')}</h2>
        <p className="muted">{t('Tus anuncios llevan el distintivo «Tienda» si vendes como tienda, y en el mercado se puede filtrar por tiendas o particulares.')}</p>
        {vende === 'ok' && <p className="flash ok" role="status">{t('Guardado.')}</p>}
        <form action={setSellerType} className="form-col">
          <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            <legend>{t('Vendo como')}</legend>
            <label className="check"><input type="radio" name="seller_type" value="particular" defaultChecked={me.seller_type !== 'tienda'} /> {t('Particular')}</label>
            <label className="check"><input type="radio" name="seller_type" value="tienda" defaultChecked={me.seller_type === 'tienda'} /> {t('Tienda (vendo como profesional)')}</label>
          </fieldset>
          <div><SubmitButton className="btn ghost" pendingText={t('Guardando…')}>{t('Guardar')}</SubmitButton></div>
        </form>
      </section>

      <section className="panel">
        <h2>{t('Idioma y moneda')}</h2>
        <p className="muted">{t('Los precios se guardan en euros; en otra moneda se muestran convertidos de forma orientativa.')}</p>
        <PrefsSwitch />
      </section>

      <section className="panel" id="avisos">
        <h2>{t('Correo y avisos')}</h2>
        <p className="muted">{t('Opcional. Sirve para recuperar tu contraseña. Además, te escribimos cuando alguien pone a la venta un coche de tu lista de deseos y cuando hay novedades en un trato. Nada de publicidad.')}</p>
        {correo && Object.hasOwn(MAIL_MSG, correo) && <p className={`flash ${MAIL_MSG[correo][0]}`} role="status">{t(MAIL_MSG[correo][1])}</p>}
        {!mailConfigured() && <p className="small muted">{t('Envío de correo sin configurar: en este entorno los correos se guardan en la carpeta data/outbox y no salen.')}</p>}
        {me.email && (
          <form action={setNotify} className="form-col">
            <p style={{ margin: 0 }}>{t('Correo confirmado:')} <strong>{me.email}</strong></p>
            <label className="check"><input type="checkbox" name="wish" value="1" defaultChecked={!!me.notify_wish} /> {t('Un coche de mi lista de deseos se pone a la venta')}</label>
            <label className="check"><input type="checkbox" name="msgs" value="1" defaultChecked={!!me.notify_msgs} /> {t('Mensajes y pasos en mis tratos')}</label>
            <div><SubmitButton className="btn ghost" pendingText={t('Guardando…')}>{t('Guardar avisos')}</SubmitButton></div>
          </form>
        )}
        {me.email_pending && <p className="small">{t('Pendiente de confirmar: {email}. Abre el enlace que te hemos enviado.', { email: me.email_pending })}</p>}
        {!me.email && <p className="small">{t('Sin un correo confirmado no podrás recuperar la cuenta si pierdes la contraseña.')}</p>}
        <form action={setEmail} className="row email-row">
          <input name="email" type="email" required maxLength={120} autoComplete="email" placeholder={t('tu@correo.com')} aria-label={t('Correo electrónico')} />
          <input name="password" type="password" required autoComplete="current-password" placeholder={t('Tu contraseña')} aria-label={t('Tu contraseña')} />
          <SubmitButton pendingText={t('Enviando…')}>{me.email ? t('Cambiar correo') : t('Confirmar correo')}</SubmitButton>
        </form>
        {(me.email || me.email_pending) && (
          <details>
            <summary>{t('Borrar mi correo y dejar de recibir avisos')}</summary>
            <form action={removeEmail} className="row email-row">
              <input name="password" type="password" required autoComplete="current-password" placeholder={t('Tu contraseña')} aria-label={t('Tu contraseña')} />
              <SubmitButton className="btn ghost">{t('Borrar mi correo')}</SubmitButton>
            </form>
          </details>
        )}
      </section>

      <section className="panel" id="clave">
        <h2>{t('Contraseña')}</h2>
        {clave === 'ok' && <p className="flash ok" role="status">{t('Contraseña cambiada. Hemos cerrado tus otras sesiones.')}</p>}
        {clave === 'mal' && <p className="flash err" role="alert">{t('La contraseña no es correcta.')}</p>}
        {clave === 'corta' && <p className="flash err" role="alert">{t('La contraseña debe tener entre 8 y 200 caracteres')}</p>}
        <form action={changePassword} className="form-col">
          <label>{t('Contraseña actual')}<input name="password" type="password" autoComplete="current-password" required /></label>
          <label>{t('Contraseña nueva (mínimo 8 caracteres)')}<input name="new" type="password" autoComplete="new-password" required minLength={8} maxLength={200} /></label>
          <div><SubmitButton className="btn ghost" pendingText={t('Guardando…')}>{t('Cambiar la contraseña')}</SubmitButton></div>
        </form>
      </section>

      <section className="panel">
        <h2>{t('Tus datos')}</h2>
        <p className="muted">{t('Descarga una copia de todo lo que guardamos sobre ti: perfil, garaje, lista de deseos, anuncios, tratos, mensajes y valoraciones.')}</p>
        <p><a href="/cuenta/datos" className="btn ghost" download>{t('Descargar mis datos')}</a></p>
        <p className="small">{LEGAL_DOCS.map((k, i) => <span key={k}>{i > 0 && ' · '}<Link href={`/legal/${k}`}>{LEGAL_TITLES[k][locale]}</Link></span>)}</p>
      </section>

      <section className="panel danger-zone">
        <h2>{t('Borrar mi cuenta')}</h2>
        <p className="muted">{t('Se eliminan tu garaje, tu lista de deseos, tus fotos, tus anuncios activos y los datos de tu perfil. Las ventas ya cerradas, los mensajes de tus tratos y las valoraciones que diste se conservan a nombre de un usuario eliminado. No se puede deshacer.')}</p>
        {error === 'pass' && <p className="flash err" role="alert">{t('La contraseña no es correcta.')}</p>}
        {(error === 'tratos' || busy > 0) && <p className="flash err" role="alert">{t('Tienes tratos en curso (reservados, pagados o enviados). Termínalos o cancélalos antes de borrar la cuenta.')} <Link href="/tratos">{t('Chat')}</Link></p>}
        {review && <p className="flash err" role="alert">{t('Hay un trato pagado en revisión. Podrás borrar la cuenta cuando un moderador lo resuelva.')}</p>}
        {busy === 0 && !review && (
          <form action={deleteAccount} className="form-col">
            <label>{t('Tu contraseña, para confirmar')}<input name="password" type="password" autoComplete="current-password" required /></label>
            <div>
              <ConfirmButton className="btn danger" danger title={t('¿Borrar tu cuenta para siempre?')} confirmLabel={t('Sí, borrar mi cuenta')}
                body={<p>{t('Perderás tu garaje, tus fotos y tu nombre de usuario @{name}. No se puede deshacer.', { name: user.username })}</p>}>
                {t('Borrar mi cuenta')}
              </ConfirmButton>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
