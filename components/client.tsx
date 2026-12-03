'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';
import Form from 'next/form';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { quickAdd, toggleWish } from '@/app/actions';
import { useI18n } from './i18n';

const ICONS: Record<string, string> = {
  '/catalogo': 'M4 5h16M4 12h16M4 19h10',
  '/mercado': 'M4 8h16l-1.5 11h-13zM8 8V6a4 4 0 0 1 8 0v2',
  '/tendencias': 'M4 18l5-6 4 3 7-9M15 6h5v5',
  '/garaje': 'M3 11l9-6 9 6v8H3zM7 19v-5h10v5',
  '/ventas': 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  '/tratos': 'M4 5h16v11H9l-5 4z',
  '/novedades': 'M13 3L5 14h6l-1 7 8-11h-6z',
};

/** Navegación principal: marca la sección actual; en móvil es una barra inferior. */
export function NavLinks({ logged, unread = 0 }: { logged: boolean; unread?: number }) {
  const path = usePathname();
  const { t } = useI18n();
  const items: [string, string][] = [
    ['/catalogo', 'Explorar'], ['/novedades', 'Novedades'], ['/mercado', 'Mercado'], ['/garaje', 'Mi garaje'],
  ];
  if (logged) items.push(['/tratos', 'Chat']);
  const active = (href: string) =>
    path.startsWith(href) || (href === '/catalogo' && (path.startsWith('/coche') || path.startsWith('/usuarios'))) ||
    (href === '/mercado' && (path.startsWith('/anuncio') || path.startsWith('/vender'))) ||
    (href === '/tratos' && path.startsWith('/ventas'));
  return (
    <nav className="nav" aria-label={t('Principal')}>
      {items.map(([href, label]) => (
        <Link key={href} href={href} className={active(href) ? 'on' : ''} aria-current={active(href) ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[href]} /></svg>
          <span>{t(label)}</span>
          {href === '/tratos' && unread > 0 && <b className="dot" aria-label={t('{n} mensajes sin leer', { n: unread })}>{unread > 9 ? '9+' : unread}</b>}
        </Link>
      ))}
    </nav>
  );
}

/** Vuelve a pedir la página cada cierto tiempo (mensajes nuevos) mientras la pestaña está visible. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!seconds) return;
    const t = setInterval(() => {
      // No refrescar mientras se escribe: se perdería el foco del mensaje a medias.
      const typing = document.activeElement instanceof HTMLTextAreaElement && document.activeElement.value;
      if (document.visibilityState === 'visible' && !typing && !document.querySelector('dialog[open]')) router.refresh();
    }, seconds * 1000);
    return () => clearInterval(t);
  }, [seconds, router]);
  return null;
}

/** Selector de 1 a 5 estrellas (radios nativos, accesible con teclado). */
export function StarsInput({ name }: { name: string }) {
  const [v, setV] = useState(0);
  const { t } = useI18n();
  return (
    <fieldset className="stars-in">
      <legend className="sr">{t('Puntuación')}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= v ? 'on' : ''} title={t('{n} de 5', { n })}>
          <input type="radio" name={name} value={n} required className="sr" onChange={() => setV(n)} />
          <span aria-hidden="true">★</span><span className="sr">{t('{n} de 5', { n })}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Botón de envío que se desactiva y avisa mientras la acción está en curso. */
export function SubmitButton({ children, className = 'btn', pendingText }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  const { t } = useI18n();
  return (
    <button className={className} disabled={pending} aria-busy={pending}>
      {pending ? pendingText ?? t('Un momento…') : children}
    </button>
  );
}

/** Pide confirmación en un diálogo antes de enviar el formulario que lo contiene. */
export function ConfirmButton({
  children, title, body, confirmLabel, className = 'btn', danger,
}: { children: React.ReactNode; title: string; body: React.ReactNode; confirmLabel: string; className?: string; danger?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useI18n();
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>{children}</button>
      <dialog ref={ref} className="confirm" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <h2>{title}</h2>
        <div className="confirm-body">{body}</div>
        <div className="confirm-actions">
          <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>{t('Cancelar')}</button>
          <SubmitButton className={`btn${danger ? ' danger' : ''}`}>{confirmLabel}</SubmitButton>
        </div>
      </dialog>
    </>
  );
}

/** Formulario de filtros: los desplegables y casillas se aplican al cambiarlos, sin pulsar nada. */
export function FilterForm({ action, children, className = 'filters' }: { action: string; children: React.ReactNode; className?: string }) {
  return (
    <Form
      action={action}
      className={className}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type === 'checkbox')) {
          e.currentTarget.requestSubmit();
        }
      }}
    >
      {children}
    </Form>
  );
}

/** Desplegable: un botón que abre un panel flotante. Se cierra al pulsar fuera, con Escape o al elegir un enlace. */
export function Desplegable({ label, children, className = '' }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, []);
  return (
    <details ref={ref} className={`drop ${className}`.trim()} onClick={(e) => { if ((e.target as HTMLElement).closest('.drop-panel a')) ref.current!.open = false; }}>
      <summary>{label}</summary>
      <div className="drop-panel">{children}</div>
    </details>
  );
}

/** Añade un coche al garaje desde cualquier tarjeta, sin salir de la página. */
export function QuickAdd({ carId, name, owned = 0 }: { carId: string; name: string; owned?: number }) {
  const [n, setN] = useState(owned);
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const add = () =>
    start(async () => {
      const r = await quickAdd(carId);
      if (r.login) {
        const qs = sp.toString();
        router.push(`/login?next=${encodeURIComponent(path + (qs ? `?${qs}` : ''))}`);
      } else if (r.ok) setN(r.owned);
    });
  return (
    <button
      type="button"
      className={`quick${n > 0 ? ' has' : ''}`}
      onClick={add}
      disabled={pending}
      title={n > 0 ? t('Tienes {n} en tu garaje · añadir otro', { n }) : t('Añadir a mi garaje')}
      aria-label={n > 0 ? t('{name}: tienes {n} en tu garaje. Añadir otro', { name, n }) : t('Añadir {name} a mi garaje', { name })}
    >
      <span aria-live="polite">{pending ? '…' : n > 0 ? `✓ ${n}` : '+'}</span>
    </button>
  );
}

const HEART = 'M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z';

/** Guarda un coche en la lista de deseos (o lo quita). `label` lo convierte en botón con texto. */
export function WishButton({ carId, name, on = false, label }: { carId: string; name: string; on?: boolean; label?: boolean }) {
  const [wished, setWished] = useState(on);
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const toggle = () =>
    start(async () => {
      const r = await toggleWish(carId);
      if (r.login) {
        const qs = sp.toString();
        router.push(`/login?next=${encodeURIComponent(path + (qs ? `?${qs}` : ''))}`);
      } else if (r.ok) setWished(r.on);
    });
  return (
    <button
      type="button"
      className={label ? `btn ghost wish-btn${wished ? ' on' : ''}` : `wish${wished ? ' on' : ''}`}
      onClick={toggle}
      disabled={pending}
      aria-pressed={wished}
      title={wished ? t('En tu lista de deseos · quitar') : t('Lo quiero: guardar en mi lista de deseos')}
      aria-label={wished ? t('Quitar {name} de mi lista de deseos', { name }) : t('Guardar {name} en mi lista de deseos', { name })}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={HEART} /></svg>
      {label && <span>{wished ? t('En tu lista de deseos') : t('Lo quiero')}</span>}
    </button>
  );
}

/** Copia al portapapeles la dirección pública del garaje. */
export function CopyLink({ path }: { path: string }) {
  const [done, setDone] = useState(false);
  const { t } = useI18n();
  return (
    <button
      type="button"
      className="btn sm ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(location.origin + path);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch { /* sin permiso de portapapeles: el enlace sigue visible para copiarlo a mano */ }
      }}
    >
      <span aria-live="polite">{done ? t('✓ Copiado') : t('Copiar enlace')}</span>
    </button>
  );
}

/** Zona para soltar una imagen arrastrándola, o elegirla con un clic. */
function DropZone({ onFile, title, hint, busy }: { onFile: (f?: File) => void; title: string; hint: string; busy?: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={`dropzone${over ? ' over' : ''}${busy ? ' busy' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
        if (f && !busy) onFile(f);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5M7 10l5-5 5 5M5 19h14" /></svg>
      <strong>{title}</strong>
      <span>{hint}</span>
      <input type="file" accept="image/*" className="sr" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
    </label>
  );
}

/** Sube una foto propia del coche: se le quita el fondo en el navegador y se guarda ya recortada. */
export function PhotoUpload({ gid, action, has }: { gid: number; action: (fd: FormData) => Promise<void>; has: boolean }) {
  const [state, setState] = useState<'idle' | 'working' | 'ready' | 'saving'>('idle');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const result = useRef<Blob | null>(null);
  const { t } = useI18n();
  const pick = async (file?: File) => {
    if (!file) return;
    setError('');
    setState('working');
    const { cutoutFile } = await import('./cutout');
    const r = await cutoutFile(file);
    if ('error' in r) {
      setState('idle');
      setError(t('No hemos podido separar el coche del fondo. Prueba con el coche solo, sobre una superficie lisa y con buena luz.'));
      return;
    }
    result.current = r.blob;
    setPreview(URL.createObjectURL(r.blob));
    setState('ready');
  };
  const save = async () => {
    if (!result.current) return;
    setState('saving');
    const fd = new FormData();
    fd.set('gid', String(gid));
    fd.set('photo', result.current, 'coche.webp');
    await action(fd);
  };
  return (
    <div className="photo-up">
      {state === 'ready' || state === 'saving' ? (
        <>
          <div className="detail-img stage"><img src={preview} alt={t('Vista previa de tu foto sin fondo')} className="cut" /></div>
          <p className="row">
            <button type="button" className="btn" onClick={save} disabled={state === 'saving'}>{state === 'saving' ? t('Guardando…') : t('Usar esta foto')}</button>
            <button type="button" className="btn ghost" onClick={() => setState('idle')} disabled={state === 'saving'}>{t('Descartar')}</button>
          </p>
        </>
      ) : (
        <DropZone busy={state === 'working'} onFile={pick}
          title={state === 'working' ? t('Quitando el fondo…') : has ? t('Cambiar mi foto') : t('Sube una foto de tu coche')}
          hint={t('Arrastra aquí la imagen o haz clic para elegirla')} />
      )}
      {error && <p className="flash err" role="alert">{error}</p>}
      <p className="muted small">{t('Haz la foto del coche solo, de lado y sobre una superficie lisa: le quitamos el fondo automáticamente en tu dispositivo.')}</p>
    </div>
  );
}

/**
 * Foto real del artículo que se vende. Se reduce en el navegador y viaja con el propio formulario
 * (campo `photo`). No se le quita el fondo: el comprador quiere ver la pieza tal cual es.
 */
export function PhotoField({ name = 'photo' }: { name?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const { t } = useI18n();
  const pick = async (file?: File) => {
    setError('');
    if (!file || !input.current) return;
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * k);
      canvas.height = Math.round(bmp.height * k);
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.82));
      if (!blob || blob.size > 900_000) throw new Error('grande');
      const dt = new DataTransfer();
      dt.items.add(new File([blob], 'foto.webp', { type: 'image/webp' }));
      input.current.files = dt.files;
      setPreview(URL.createObjectURL(blob));
    } catch {
      setError(t('No hemos podido preparar esa foto. Prueba con otra imagen.'));
    }
  };
  const clear = () => {
    if (input.current) input.current.value = '';
    setPreview('');
  };
  return (
    <div className="photo-field">
      <input ref={input} type="file" name={name} className="sr" tabIndex={-1} aria-hidden="true" />
      {preview ? (
        <div className="photo-prev">
          <img src={preview} alt={t('Foto de tu coche para el anuncio')} />
          <button type="button" className="link" onClick={clear}>{t('Quitar la foto')}</button>
        </div>
      ) : (
        <DropZone onFile={pick} title={t('Sube una foto de la pieza que vendes')} hint={t('Arrastra aquí la imagen o haz clic para elegirla')} />
      )}
      {error && <p className="flash err" role="alert">{error}</p>}
      <span className="small muted">{t('Una foto real de la pieza que vendes. Los anuncios con foto generan más confianza.')}</span>
    </div>
  );
}
