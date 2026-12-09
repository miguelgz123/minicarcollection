'use client';
// Lo que solo hace la app (Capacitor). La app abre esta misma web desde nuestro servidor y añade su marca al
// agente de usuario; los módulos nativos se cargan solo dentro de la app, así la web normal no los descarga.

import { APP_UA, PUSH_UA } from '@/lib/codigo.mjs';

export const isApp = () => typeof navigator !== 'undefined' && navigator.userAgent.includes(APP_UA);
/** La app se compiló con el archivo de Firebase: puede pedir permiso de avisos sin cerrarse. */
const canPush = () => typeof navigator !== 'undefined' && navigator.userAgent.includes(PUSH_UA);
const TOKEN_KEY = 'g164-push-token';

/**
 * Lee el texto de una foto en el propio teléfono (ML Kit, sin internet): la foto no sale del móvil.
 * Si no encuentra nada derecho, prueba la foto girada (cartón de lado). Devuelve '' fuera de la app.
 */
export async function leerTexto(dataUrl: string): Promise<string> {
  if (!isApp()) return '';
  const { CapacitorPluginMlKitTextRecognition: ocr } = await import('@pantrist/capacitor-plugin-ml-kit-text-recognition');
  const base64Image = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const a = await ocr.detectText({ base64Image, rotation: 0 });
  if (/[A-Z0-9]{5}/i.test(a.text)) return a.text;
  const b = await ocr.detectText({ base64Image, rotation: 90 });
  return `${a.text}\n${b.text}`;
}

/** Ruta interna segura a partir de un enlace o un aviso: solo rutas de esta web («/…», nunca «//otro-sitio»). */
export function rutaInterna(url: string | undefined | null, host: string): string | null {
  const p = rutaDe(url, host);
  // Un trato de la web se abre en su pantalla de la app.
  return p?.replace(/^\/tratos\/(\d+)(?=$|[?#])/, '/m/chat/$1') ?? null;
}
function rutaDe(url: string | undefined | null, host: string): string | null {
  if (!url) return null;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    const u = new URL(url);
    if (u.protocol === 'minicarcollection:') return `/${u.host}${u.pathname === '/' ? '' : u.pathname}${u.search}` || '/m';
    if ((u.protocol === 'https:' || u.protocol === 'http:') && u.host === host) return `${u.pathname}${u.search}`;
  } catch { /* enlace roto */ }
  return null;
}

let listo = false;

/**
 * Se llama una vez al abrir la app: enlaces que abren la app y toques en los avisos llevan a su pantalla,
 * y con sesión iniciada se registra el teléfono para los avisos de mensajes. Sin sesión, se da de baja.
 */
export async function arrancarApp(logged: boolean, go: (path: string) => void, canal = 'Mensajes') {
  if (!isApp()) return;
  if (!listo) {
    listo = true;
    const { App } = await import('@capacitor/app');
    await App.addListener('appUrlOpen', (e) => { const p = rutaInterna(e.url, location.host); if (p) go(p); });
    if (canPush()) {
      const { PushNotifications } = await import('@capacitor/push-notifications');
      const { Capacitor } = await import('@capacitor/core');
      // Canal de Android con aviso emergente para los mensajes de los tratos (lib/avisos-movil.mjs > channel_id).
      if (Capacitor.getPlatform() === 'android') await PushNotifications.createChannel({ id: 'mensajes', name: canal, importance: 4, visibility: 0 }).catch(() => {});
      await PushNotifications.addListener('registration', (tok) => { void guardarToken(tok.value); });
      await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
        const p = rutaInterna(String(a.notification.data?.url ?? ''), location.host);
        if (p) go(p);
      });
    }
  }
  if (!canPush()) return;
  if (logged) await pedirAvisos();
  else await bajaAvisos();
}

async function pedirAvisos() {
  const { PushNotifications } = await import('@capacitor/push-notifications');
  let p = await PushNotifications.checkPermissions();
  if (p.receive === 'prompt' || p.receive === 'prompt-with-rationale') p = await PushNotifications.requestPermissions();
  if (p.receive === 'granted') await PushNotifications.register();
}

async function guardarToken(token: string) {
  const { Capacitor } = await import('@capacitor/core');
  const r = await fetch('/avisos/movil', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, platform: Capacitor.getPlatform() }),
  }).catch(() => null);
  if (r?.ok) try { localStorage.setItem(TOKEN_KEY, token); } catch { /* sin almacenamiento */ }
}

/**
 * Sin sesión no se puede pedir la baja (el servidor la exige): el token ya se dio de baja al salir, porque
 * lib/auth.ts > endSession lo borra con la sesión. Aquí solo se olvida la copia local.
 */
async function bajaAvisos() {
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* sin almacenamiento */ }
}
