'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { quickAdd } from '@/app/actions';
import { CarImage } from '@/components/CarImage';
import { useI18n } from '@/components/i18n';
import { BIENVENIDA_KEY, fotoFile, readFoto, readLista, reduce, saveFoto, saveLista, type Escaneado } from './foto';
import { isApp, leerTexto } from './nativo';
import { codesFromText } from '@/lib/codigo.mjs';

const canCam = () => typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const CAMERA = 'M4 8h3l2-3h6l2 3h3v11H4z M12 17a4 4 0 100-8 4 4 0 000 8z';
const GALLERY = 'M4 5h16v14H4z M4 15l4-4 4 4 3-3 5 5 M15.5 9.5h.01';
const CLOSE = 'M6 6l12 12M18 6L6 18';

/** Inicio: la primera vez se pasa por la bienvenida (se recuerda en este teléfono). */
export function PrimeraVez() {
  const router = useRouter();
  useEffect(() => {
    try { if (!localStorage.getItem(BIENVENIDA_KEY)) router.replace('/m/bienvenida'); } catch { /* sin almacenamiento: se queda en inicio */ }
  }, [router]);
  return null;
}

/** Bienvenida: pedir la cámara (o dejarlo para luego) y entrar. */
export function PermisoCamara() {
  const { t } = useI18n();
  const router = useRouter();
  const [estado, setEstado] = useState<'' | 'ok' | 'no' | 'sin'>('');
  const entrar = () => {
    try { localStorage.setItem(BIENVENIDA_KEY, '1'); } catch { /* da igual */ }
    router.push('/m');
  };
  const pedir = async () => {
    if (!canCam()) { setEstado('sin'); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      s.getTracks().forEach((tr) => tr.stop());
      setEstado('ok');
      setTimeout(entrar, 700);
    } catch { setEstado('no'); }
  };
  return (
    <>
      <div className="mv-acts">
        <button type="button" className="mv-btn block" onClick={pedir}><Ico d={CAMERA} />{t('Permitir la cámara')}</button>
        <button type="button" className="mv-btn ghost block" onClick={entrar}>{estado ? t('Seguir') : t('Ahora no')}</button>
      </div>
      <p className="mv-note" role="status">
        {estado === 'ok' && t('Cámara lista. Entrando…')}
        {estado === 'no' && t('No has dado permiso. Puedes escanear igualmente eligiendo una foto, o activarlo después en los ajustes del navegador.')}
        {estado === 'sin' && t('Este navegador no deja usar la cámara en directo desde esta dirección (hace falta HTTPS). El escáner abrirá la cámara del teléfono para hacer la foto.')}
      </p>
    </>
  );
}

/** Escáner: visor en directo si se puede; si no, la cámara del sistema o la galería. */
export function Escaner({ modo: modo0, serie: serie0 }: { modo: 'suelto' | 'blister'; serie: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [modo, setModo] = useState(modo0);
  const [serie, setSerie] = useState(serie0);
  const [cam, setCam] = useState<'pidiendo' | 'on' | 'no'>('pidiendo');
  const [codigo, setCodigo] = useState('');
  const [n, setN] = useState(0);
  const [flash, setFlash] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setN(readLista().length); }, []);
  useEffect(() => {
    if (!canCam()) { setCam('no'); return; }
    let stream: MediaStream | null = null;
    let off = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (off) { s.getTracks().forEach((tr) => tr.stop()); return; }
        stream = s;
        if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}); }
        setCam('on');
      })
      .catch(() => setCam('no'));
    return () => { off = true; stream?.getTracks().forEach((tr) => tr.stop()); };
  }, []);

  const [aviso, setAviso] = useState<{ text: string; login?: boolean } | null>(null);
  const [app, setApp] = useState(false);
  useEffect(() => { setApp(isApp()); }, []);

  const ir = (extra: Record<string, string>) => {
    const q = new URLSearchParams({ modo, ...extra });
    if (serie) q.set('serie', '1');
    router.push(`/m/escanear/resultado?${q}`);
  };
  const errorFoto: Record<string, string> = {
    sin_clave: t('El reconocimiento por foto aún no está activado en este servidor. Busca el coche a mano.'),
    login: t('Entra en tu cuenta para reconocer coches por foto.'),
    tope_dia: t('Has llegado a las fotos de hoy. Mañana podrás seguir; mientras, búscalo a mano.'),
    tope_mes: t('Has llegado a las fotos de este mes. Mientras, búscalo a mano.'),
    tope_web: t('Hoy se han reconocido muchas fotos y hemos parado hasta mañana. Búscalo a mano.'),
    foto: t('No hemos podido leer esa foto. Prueba con otra.'),
    ocupado: t('El reconocimiento está ocupado. Prueba otra vez en un momento.'),
    red: t('Sin conexión con el servidor. Prueba otra vez.'),
  };
  /** Coche suelto: la foto pequeña (1.000 px, sin ubicación) va a nuestro servidor, que pregunta a Claude. */
  const reconocer = async (src: Blob) => {
    const small = await (await fetch(await reduce(src, 1000))).blob();
    const r = await fetch('/escaner/foto', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: small }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { ok?: boolean; ids?: string[]; ve?: string; error?: string } | null : null;
    if (j?.ok && j.ids?.length) return ir({ ids: j.ids.join(','), ve: j.ve ?? '' });
    if (j?.ok) return setAviso({ text: t('No hemos encontrado ese coche en el catálogo. Búscalo a mano.') });
    const code = j?.error ?? (r ? 'api' : 'red');
    setAviso({ text: errorFoto[code] ?? t('No se ha podido reconocer la foto. Prueba otra vez o búscalo a mano.'), login: code === 'login' });
  };
  /** Blíster: el código se lee en el propio teléfono; la foto no sale de él. */
  const leerCodigo = async (src: Blob) => {
    const codes = codesFromText(await leerTexto(await reduce(src, 2000))) as string[];
    if (codes.length) return ir({ codigo: codes.join(',') });
    setAviso({ text: t('No hemos podido leer el código. Acerca la cámara a la parte de atrás del cartón, con luz, o escríbelo. En las cajas Silver Series vale el código de atrás, no el de delante.') });
  };
  const seguir = async (src: Blob) => {
    setAviso(null);
    saveFoto(await reduce(src));
    const typed = codigo.trim();
    if (modo === 'blister' && typed) return ir({ codigo: typed });
    if (modo === 'blister' && app) return leerCodigo(src);
    if (modo === 'suelto') return reconocer(src);
    ir({});
  };
  const procesar = async (get: () => Promise<Blob>) => {
    if (busy) return;
    setBusy(true);
    try { await seguir(await get()); } catch { setAviso({ text: t('No se ha podido reconocer la foto. Prueba otra vez o búscalo a mano.') }); } finally { setBusy(false); }
  };
  const disparar = () => {
    if (!video.current) return;
    setFlash(true); setTimeout(() => setFlash(false), 260);
    const v = video.current;
    void procesar(async () => (await fetch(await reduce(v, 2000))).blob());
  };
  const elegir = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) void procesar(async () => f);
  };
  const hint = modo === 'blister'
    ? t('Encaja el blíster entero dentro del marco.')
    : t('Pon el coche de lado, entero dentro del marco.');

  return (
    <div className="mv-scan">
      {cam === 'on' || cam === 'pidiendo' ? <video ref={video} playsInline muted autoPlay /> : (
        <div className="mv-nocam">
          <Ico d={CAMERA} />
          <p>{t('Aquí no hay visor en directo: el navegador solo lo permite con HTTPS. Pulsa el disparador y se abrirá la cámara del teléfono.')}</p>
        </div>
      )}
      <div className={`mv-frame ${modo}`} aria-hidden="true"><i /><i /><i /><i /></div>
      {flash && <div className="mv-flash" />}

      <div className="mv-scan-top">
        <Link href="/m" className="mv-icon" aria-label={t('Cerrar el escáner')}><Ico d={CLOSE} /></Link>
        <div className="mv-seg" role="group" aria-label={t('Qué vas a escanear')}>
          <button type="button" aria-pressed={modo === 'suelto'} onClick={() => setModo('suelto')}>{t('Suelto')}</button>
          <button type="button" aria-pressed={modo === 'blister'} onClick={() => setModo('blister')}>{t('Blíster')}</button>
        </div>
        <span className="mv-icon-gap" />
      </div>

      <div className="mv-scan-mid"><p className={`mv-scan-hint ${modo}`}>{hint}</p></div>

      <div className="mv-scan-bot">
        {modo === 'blister' && (
          <div className="mv-codein">
            <label htmlFor="mv-codigo">{t('Código del cartón (opcional)')}</label>
            <input id="mv-codigo" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder={t('p. ej. HRR75')} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </div>
        )}
        {aviso ? (
          <p className="mv-demo" role="alert"><span>{aviso.text}{' '}
            {aviso.login
              ? <Link href={`/login?next=${encodeURIComponent('/m/escanear?modo=suelto')}`}>{t('Entrar')}</Link>
              : <Link href={`/m/escanear/resultado?modo=${modo}`}>{t('Buscar a mano')}</Link>}
          </span></p>
        ) : busy ? (
          <p className="mv-demo" role="status"><span>{modo === 'blister' ? t('Leyendo el código…') : t('Buscando tu coche…')}</span></p>
        ) : (
          <p className="mv-demo" role="note"><span>{modo === 'blister'
            ? (app ? t('Enfoca la parte de atrás del cartón: el código se lee en tu teléfono y la foto no sale de él.') : t('Fuera de la app, escribe el código del cartón.'))
            : t('Mandamos la foto, sin ubicación y reducida, para reconocer el coche. No se guarda.')}</span></p>
        )}
        <div className="mv-scan-row">
          <label className="mv-round" aria-label={t('Elegir una foto de la galería')}>
            <Ico d={GALLERY} />
            <input type="file" accept="image/*" onChange={elegir} />
          </label>
          {cam === 'on' ? (
            <button type="button" className="mv-shutter" onClick={disparar} disabled={busy} aria-label={t('Hacer la foto')}>{t('Hacer la foto')}</button>
          ) : (
            <label className="mv-shutter" aria-label={t('Hacer la foto')}>
              <input type="file" accept="image/*" capture="environment" onChange={elegir} />
            </label>
          )}
          {serie ? (
            <Link href="/m/escanear/coleccion" className="mv-round mv-count" aria-label={t('Ver lo escaneado')}>
              <span>{t('Lista')}</span><b>{n}</b>
            </Link>
          ) : <span className="mv-round" style={{ visibility: 'hidden' }} aria-hidden="true" />}
        </div>
        <label className="mv-switch">
          <input type="checkbox" checked={serie} onChange={(e) => setSerie(e.target.checked)} />
          <span>{t('Escanear una colección entera')}</span>
        </label>
      </div>
    </div>
  );
}

/** La foto que acabas de hacer (vive en este teléfono, en sessionStorage). */
export function TuFoto() {
  const { t } = useI18n();
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { setSrc(readFoto()); }, []);
  return (
    <span className="mv-pic">
      {src ? <img src={src} alt={t('Tu foto')} /> : <CarImage src={null} alt="" />}
    </span>
  );
}

/** En modo colección, «es este» lo apunta en la lista y vuelve a la cámara. */
export function Apuntar({ car, modo }: { car: Escaneado; modo: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const apuntar = () => {
    saveLista([{ ...car, modo }, ...readLista()]);
    router.push(`/m/escanear?serie=1&modo=${modo}`);
  };
  return <button type="button" className="mv-btn block sm" onClick={apuntar}>{t('Es este: a la lista')}</button>;
}

/** Lista de la colección escaneada y alta de todo en el garaje. */
export function Coleccion({ muestra }: { muestra: Escaneado[] }) {
  const { t, tn } = useI18n();
  const router = useRouter();
  const [lista, setLista] = useState<Escaneado[] | null>(null);
  const [hechos, setHechos] = useState(0);
  const [fin, setFin] = useState('');
  const [pending, start] = useTransition();

  useEffect(() => {
    let l = readLista();
    if (!l.length && muestra.length) { l = muestra; saveLista(l); }
    setLista(l);
  }, [muestra]);
  const quitar = (i: number) => setLista((l) => { const v = (l ?? []).filter((_, k) => k !== i); saveLista(v); return v; });
  const vaciar = () => { saveLista([]); setLista([]); setFin(''); };
  const todo = () => start(async () => {
    const l = lista ?? [];
    let ok = 0;
    for (const c of l) {
      const r = await quickAdd(c.id);
      if (r.login) { router.push(`/login?next=${encodeURIComponent('/m/escanear/coleccion')}`); return; }
      if (r.ok) { ok++; setHechos(ok); }
    }
    saveLista([]); setLista([]);
    setFin(tn(ok, 'Añadido {n} coche a tu garaje.', 'Añadidos {n} coches a tu garaje.'));
  });

  if (lista === null) return <p className="mv-p">{t('Cargando…')}</p>;
  return (
    <>
      {fin && (
        <div className="mv-ok" role="status">{fin} <Link className="mv-link" href="/m/garaje">{t('Ver mi garaje')}</Link></div>
      )}
      <div className="mv-big-count"><b>{lista.length}</b><span className="muted">{tn(lista.length, 'coche escaneado', 'coches escaneados')}</span></div>
      {lista.length === 0 ? (
        <section className="mv-empty">
          <p>{t('La lista está vacía. Escanea los coches uno detrás de otro y aparecerán aquí.')}</p>
          <Link className="mv-btn block" href="/m/escanear?serie=1">{t('Empezar a escanear')}</Link>
        </section>
      ) : (
        <>
          <ul className="mv-rows">
            {lista.map((c, i) => (
              <li key={`${c.id}-${i}`}>
                <span className="mv-pic"><CarImage src={c.image_url} alt="" color={c.color} width={200} /></span>
                <span className="mv-what">
                  <strong>{c.name}</strong>
                  <small>{[c.year, c.series].filter(Boolean).join(' · ')}{c.modo === 'blister' ? ` · ${t('Blíster')}` : ''}</small>
                </span>
                <button type="button" className="mv-icon" onClick={() => quitar(i)} aria-label={t('Quitar {name} de la lista', { name: c.name })}><Ico d={CLOSE} /></button>
              </li>
            ))}
          </ul>
          <div className="mv-acts two">
            <Link className="mv-btn ghost" href="/m/escanear?serie=1">{t('Seguir escaneando')}</Link>
            <button type="button" className="mv-link" style={{ justifyContent: 'center' }} onClick={vaciar}>{t('Vaciar la lista')}</button>
          </div>
          <div className="mv-sticky-act">
            <button type="button" className="mv-btn block" onClick={todo} disabled={pending}>
              {pending ? t('Añadiendo… {n} de {total}', { n: hechos, total: lista.length }) : t('Añadir todo al garaje ({n})', { n: lista.length })}
            </button>
          </div>
        </>
      )}
    </>
  );
}

/** Ficha: añadir una unidad al garaje sin salir de la pantalla. */
export function AnadirGaraje({ carId, owned }: { carId: string; owned: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const [n, setN] = useState(owned);
  const [pending, start] = useTransition();
  const add = () => start(async () => {
    const r = await quickAdd(carId);
    if (r.login) router.push(`/login?next=${encodeURIComponent(`/m/coche/${carId}`)}`);
    else if (r.ok) setN(r.owned);
  });
  return (
    <button type="button" className="mv-btn block" onClick={add} disabled={pending} aria-live="polite">
      {pending ? '…' : n > 0 ? t('En tu garaje: {n} · añadir otro', { n }) : t('Añadir a mi garaje')}
    </button>
  );
}

/** Vender: la foto del escáner entra sola en el formulario; si no hay, se hace una. */
export function FotoAnuncio() {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [origen, setOrigen] = useState<'escaner' | 'nueva' | ''>('');
  useEffect(() => {
    const f = readFoto();
    if (!f || !input.current) return;
    fotoFile(f).then((file) => {
      const dt = new DataTransfer();
      dt.items.add(file);
      if (input.current) { input.current.files = dt.files; setSrc(f); setOrigen('escaner'); }
    }).catch(() => {});
  }, []);
  const cambiar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    // Se redibuja para quitar la ubicación y aligerarla; el archivo limpio sustituye al original.
    const limpia = await reduce(f);
    const file = await fotoFile(limpia);
    const dt = new DataTransfer();
    dt.items.add(file);
    if (input.current) input.current.files = dt.files;
    setSrc(limpia); setOrigen('nueva');
  };
  return (
    <fieldset>
      <legend>{t('Foto')} {origen === 'escaner' && <span className="mv-auto">{t('De tu escaneo')}</span>}</legend>
      <div className="mv-photo">
        {src ? <img src={src} alt={t('Foto del anuncio')} /> : (
          <span className="mv-photo-empty"><Ico d={CAMERA} />{t('Haz una foto de tu coche: es lo que verá el comprador.')}</span>
        )}
        <label className="mv-round" aria-label={src ? t('Cambiar la foto') : t('Hacer la foto')}>
          <Ico d={CAMERA} />
          <input ref={input} type="file" name="photo" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={cambiar} />
        </label>
      </div>
      <p className="mv-help">{t('Se quita la ubicación de la foto antes de subirla.')}</p>
    </fieldset>
  );
}
