'use client';

import { createElement, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { cutoutOf } from './cutout';
import { useI18n } from './i18n';

type State = { state: 'none' | 'pending' | 'failed' | 'ready'; version?: string; waited?: number };

/** Visor 3D: se gira arrastrando, se acerca con la rueda o pellizcando, y se puede mirar por debajo. */
export function ModelViewer({ src, alt }: { src: string; alt: string }) {
  const [ready, setReady] = useState(false);
  const { t } = useI18n();
  useEffect(() => {
    let alive = true;
    import('@google/model-viewer').then(() => alive && setReady(true));
    return () => { alive = false; };
  }, []);
  if (!ready) return <div className="viewer3d wait" role="status">{t('Cargando el visor 3D…')}</div>;
  return createElement('model-viewer', {
    // Pintura de coche: algo de brillo y reflejos, en vez del acabado mate que trae el modelo.
    ref: (el: HTMLElement | null) => {
      if (!el) return;
      el.addEventListener('load', () => {
        const model = (el as unknown as { model?: { materials: { pbrMetallicRoughness: { setRoughnessFactor(n: number): void; setMetallicFactor(n: number): void } }[] } }).model;
        for (const m of model?.materials ?? []) {
          m.pbrMetallicRoughness.setRoughnessFactor(0.42);
          m.pbrMetallicRoughness.setMetallicFactor(0.12);
        }
      }, { once: true });
    },
    class: 'viewer3d',
    src,
    alt,
    'camera-controls': true,
    'touch-action': 'pan-y',
    'auto-rotate': true,
    'auto-rotate-delay': 1500,
    'rotation-per-second': '24deg',
    'interaction-prompt': 'none',
    'shadow-intensity': '1',
    'shadow-softness': '0.9',
    exposure: '1',
    'environment-image': 'neutral',
    // sin límite de ángulo vertical: se puede ver el coche desde abajo
    'min-camera-orbit': 'auto 0deg auto',
    'max-camera-orbit': 'auto 180deg auto',
    'camera-orbit': '-40deg 72deg 85%',
    loading: 'eager',
  });
}

/**
 * Bloque 3D de «Mi coche»: muestra el modelo si existe, o permite pedirlo y sigue la generación.
 * `photo` es la foto de la que saldrá el modelo: la propia (/foto/…) o la del catálogo.
 */
export function Model3D({
  gid, name, photo, initial, request, remove,
}: {
  gid: number; name: string; photo: string | null; initial: State;
  request: (fd: FormData) => Promise<{ ok: boolean; error?: string }>;
  remove: (fd: FormData) => Promise<void>;
}) {
  const [st, setSt] = useState<State>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  const { t } = useI18n();

  // Mientras se genera, se pregunta el estado cada pocos segundos.
  useEffect(() => {
    if (st.state !== 'pending') return;
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/modelo/${gid}?estado`, { cache: 'no-store' });
        if (r.ok) setSt(await r.json());
      } catch { /* se reintenta en la siguiente vuelta */ }
    }, 3000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [st, gid]);

  const ask = async () => {
    if (!photo) return;
    setBusy(true);
    setError('');
    const fd = new FormData();
    fd.set('gid', String(gid));
    try {
      if (!photo.startsWith('/foto/')) {
        // Sin foto propia: se envía el recorte de la foto del catálogo que ya hizo este navegador.
        const cut = await cutoutOf(photo, photo.replace('/revision/latest', '/revision/latest/scale-to-width-down/640'));
        if (!cut) throw new Error(t('No hemos podido separar el coche del fondo en esta foto. Sube una foto tuya del coche y vuelve a intentarlo.'));
        fd.set('photo', await (await fetch(cut)).blob(), 'coche.webp');
      }
      const r = await request(fd);
      if (!r.ok) throw new Error(r.error ?? t('No se pudo pedir el modelo.'));
      setSt({ state: 'pending', waited: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('No se pudo pedir el modelo.'));
    }
    setBusy(false);
  };
  const drop = async () => {
    const fd = new FormData();
    fd.set('gid', String(gid));
    await remove(fd);
    setSt({ state: 'none' });
    router.refresh();
  };

  if (st.state === 'ready') {
    return (
      <div className="m3d">
        <ModelViewer src={`/modelo/${gid}?v=${st.version}`} alt={t('Modelo 3D de {name}', { name })} />
        <p className="muted small">
          {t('Arrastra para girarlo, también por debajo. Modelo generado por IA a partir de una sola foto: lo que no se ve en ella (el otro lado, los bajos) es una recreación, no el coche real.')}
        </p>
        <p className="row">
          <button type="button" className="btn sm ghost" onClick={ask} disabled={busy || !photo}>{busy ? t('Enviando…') : t('Volver a generar')}</button>
          <button type="button" className="link" onClick={drop}>{t('Quitar el modelo 3D')}</button>
        </p>
        {error && <p className="flash err" role="alert">{error}</p>}
      </div>
    );
  }
  if (st.state === 'pending') {
    const stuck = (st.waited ?? 0) > 90;
    return (
      <div className="m3d">
        <div className="viewer3d wait" role="status">
          <span className="spin" aria-hidden="true" />
          {stuck ? t('En cola: el generador 3D no está respondiendo.') : t('Generando el modelo 3D… suele tardar menos de un minuto.')}
        </div>
        {stuck && <p className="muted small">{t('El generador se arranca aparte con')} <code>npm run 3d:worker</code>. {t('En cuanto esté en marcha, el modelo aparecerá aquí.')}</p>}
        <p className="row"><button type="button" className="link" onClick={drop}>{t('Cancelar')}</button></p>
      </div>
    );
  }
  return (
    <div className="m3d">
      <p className="row">
        <button type="button" className="btn ghost" onClick={ask} disabled={busy || !photo}>
          {busy ? t('Preparando la foto…') : st.state === 'failed' ? t('Reintentar el modelo 3D') : t('Generar modelo 3D')}
        </button>
      </p>
      {st.state === 'failed' && <p className="flash err" role="alert">{t('No se pudo generar el modelo con esta foto. Prueba con otra, con el coche solo y de lado.')}</p>}
      {error && <p className="flash err" role="alert">{error}</p>}
      <p className="muted small">
        {photo
          ? t('Crea un modelo que puedes girar y ver por debajo, a partir de la foto de arriba. Funciona mejor con el coche en tres cuartos, entero y bien iluminado.')
          : t('Este coche no tiene foto: sube una tuya para poder generar su modelo 3D.')}
      </p>
    </div>
  );
}
