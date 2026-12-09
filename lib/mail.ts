import fs from 'node:fs';
import path from 'node:path';
import { logError } from './errlog.mjs';
import { dataPath } from './paths.mjs';
import { SITE } from './site';

// Envío de correo por SMTP (vale cualquier proveedor): SMTP_URL="smtps://usuario:clave@servidor:465" y
// MAIL_FROM="Mini Car Collection <avisos@tudominio>". Sin SMTP_URL no se envía nada: cada correo se guarda como
// archivo de texto en data/outbox/ para poder revisarlo en local.
export const mailConfigured = () => !!process.env.SMTP_URL;
const OUTBOX = dataPath('outbox');

export async function sendMail(m: { to: string; subject: string; text: string }) {
  const from = process.env.MAIL_FROM ?? `${SITE.name} <no-reply@localhost>`;
  try {
    if (mailConfigured()) {
      const { createTransport } = await import('nodemailer');
      await createTransport(process.env.SMTP_URL!).sendMail({ from, to: m.to, subject: m.subject, text: m.text });
    } else {
      await fs.promises.mkdir(OUTBOX, { recursive: true });
      const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6)}.txt`;
      await fs.promises.writeFile(path.join(OUTBOX, name), `From: ${from}\nTo: ${m.to}\nSubject: ${m.subject}\n\n${m.text}\n`);
    }
    return true;
  } catch (e) {
    // Un aviso que no sale no debe romper la acción del usuario.
    // El mensaje del servidor de correo puede traer la dirección: logError la quita.
    logError('mail', e);
    return false;
  }
}
