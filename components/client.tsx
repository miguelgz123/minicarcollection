'use client';

import { useRef, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';
import Form from 'next/form';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { quickAdd, toggleWish } from '@/app/actions';

const ICONS: Record<string, string> = {
  '/catalogo': 'M4 5h16M4 12h16M4 19h10',
  '/mercado': 'M4 8h16l-1.5 11h-13zM8 8V6a4 4 0 0 1 8 0v2',
  '/tendencias': 'M4 18l5-6 4 3 7-9M15 6h5v5',
  '/garaje': 'M3 11l9-6 9 6v8H3zM7 19v-5h10v5',
  '/ventas': 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
};

/** Navegación principal: marca la sección actual; en móvil es una barra inferior. */
export function NavLinks({ logged }: { logged: boolean }) {
  const path = usePathname();
  const items: [string, string][] = [
    ['/catalogo', 'Explorar'], ['/mercado', 'Mercado'], ['/garaje', 'Mi garaje'],
  ];
  if (logged) items.push(['/ventas', 'Ventas']);
  const active = (href: string) =>
    path.startsWith(href) || (href === '/catalogo' && path.startsWith('/coche')) ||
    (href === '/mercado' && (path.startsWith('/anuncio') || path.startsWith('/vender')));
  return (
    <nav className="nav" aria-label="Principal">
      {items.map(([href, label]) => (
        <Link key={href} href={href} className={active(href) ? 'on' : ''} aria-current={active(href) ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[href]} /></svg>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Botón de envío que se desactiva y avisa mientras la acción está en curso. */
export function SubmitButton({ children, className = 'btn', pendingText }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} aria-busy={pending}>
      {pending ? pendingText ?? 'Un momento…' : children}
    </button>
  );
}

/** Pide confirmación en un diálogo antes de enviar el formulario que lo contiene. */
export function ConfirmButton({
  children, title, body, confirmLabel, className = 'btn', danger,
}: { children: React.ReactNode; title: string; body: React.ReactNode; confirmLabel: string; className?: string; danger?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>{children}</button>
      <dialog ref={ref} className="confirm" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <h2>{title}</h2>
        <div className="confirm-body">{body}</div>
        <div className="confirm-actions">
          <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>Cancelar</button>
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

/** Añade un coche al garaje desde cualquier tarjeta, sin salir de la página. */
export function QuickAdd({ carId, name, owned = 0 }: { carId: string; name: string; owned?: number }) {
  const [n, setN] = useState(owned);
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
      title={n > 0 ? `Tienes ${n} en tu garaje · añadir otro` : 'Añadir a mi garaje'}
      aria-label={n > 0 ? `${name}: tienes ${n} en tu garaje. Añadir otro` : `Añadir ${name} a mi garaje`}
    >
      <span aria-live="polite">{pending ? '…' : n > 0 ? `✓ ${n}` : '+'}</span>
    </button>
  );
}

const HEART = 'M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z';

/** Guarda un coche en la lista de deseos (o lo quita). `label` lo convierte en botón con texto. */
export function WishButton({ carId, name, on = false, label }: { carId: string; name: string; on?: boolean; label?: boolean }) {
  const [wished, setWished] = useState(on);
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
      title={wished ? 'En tu lista de deseos · quitar' : 'Lo quiero: guardar en mi lista de deseos'}
      aria-label={`${wished ? 'Quitar' : 'Guardar'} ${name} ${wished ? 'de' : 'en'} mi lista de deseos`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={HEART} /></svg>
      {label && <span>{wished ? 'En tu lista de deseos' : 'Lo quiero'}</span>}
    </button>
  );
}

/** Copia al portapapeles la dirección pública del garaje. */
export function CopyLink({ path }: { path: string }) {
  const [done, setDone] = useState(false);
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
      <span aria-live="polite">{done ? '✓ Copiado' : 'Copiar enlace'}</span>
    </button>
  );
}

/** Sube una foto propia del coche: se le quita el fondo en el navegador y se guarda ya recortada. */
export function PhotoUpload({ gid, action, has }: { gid: number; action: (fd: FormData) => Promise<void>; has: boolean }) {
  const [state, setState] = useState<'idle' | 'working' | 'ready' | 'saving'>('idle');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const result = useRef<Blob | null>(null);
  const pick = async (file?: File) => {
    if (!file) return;
    setError('');
    setState('working');
    const { cutoutFile } = await import('./cutout');
    const r = await cutoutFile(file);
    if ('error' in r) {
      setState('idle');
      setError('No hemos podido separar el coche del fondo. Prueba con el coche solo, sobre una superficie lisa y con buena luz.');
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
          <div className="detail-img stage"><img src={preview} alt="Vista previa de tu foto sin fondo" className="cut" /></div>
          <p className="row">
            <button type="button" className="btn" onClick={save} disabled={state === 'saving'}>{state === 'saving' ? 'Guardando…' : 'Usar esta foto'}</button>
            <button type="button" className="btn ghost" onClick={() => setState('idle')} disabled={state === 'saving'}>Descartar</button>
          </p>
        </>
      ) : (
        <label className={`btn ghost${state === 'working' ? ' busy' : ''}`}>
          {state === 'working' ? 'Quitando el fondo…' : has ? 'Cambiar mi foto' : 'Usar mi propia foto'}
          <input type="file" accept="image/*" className="sr" disabled={state === 'working'} onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      )}
      {error && <p className="flash err" role="alert">{error}</p>}
      <p className="muted small">Haz la foto del coche solo, de lado y sobre una superficie lisa: le quitamos el fondo automáticamente en tu dispositivo.</p>
    </div>
  );
}
