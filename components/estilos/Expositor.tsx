'use client';

import { createElement, useEffect, useRef, useState, type RefObject } from 'react';
import { useI18n } from '@/components/i18n';

/**
 * Expositor de portada: el coche gira solo sobre su eje y se puede girar a mano en cualquier dirección.
 * La foto recortada de siempre se ve desde el principio y se queda si no hay modelo 3D, si el navegador no
 * puede pintarlo, si falla la carga o si el dispositivo no debe cargarlo (móvil, ahorro de datos, red lenta).
 * Ningún modelo se pide antes de que la página haya cargado con la foto pintada y el navegador esté libre,
 * y solo se pide el del coche que está en pantalla. `eager` solo afecta a la foto, no al modelo.
 */
export function Expositor(p: { model: string; img: string; alt: string; eager?: boolean }) {
  return /\.(spz|ksplat|splat|ply)$/.test(p.model) ? <Splat {...p} /> : <Malla {...p} />;
}

/** Si este navegador debe cargar un modelo 3D. Si no, se queda la foto. */
function admite3D(): boolean {
  try {
    // Móvil (el mismo corte que el resto del sitio) y quien pide menos movimiento: foto.
    if (matchMedia('(max-width: 860px)').matches) return false;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    // Ahorro de datos o red lenta: foto.
    const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (c?.saveData || ['slow-2g', '2g', '3g'].includes(c?.effectiveType ?? '')) return false;
    // Sin WebGL 2 no hay visor. El contexto de prueba se suelta en seguida.
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Luz verde para pedir el modelo: la página ha terminado de cargar, la foto está pintada, el navegador está
 * libre (requestIdleCallback) y la foto está en pantalla. Fuera de pantalla (más abajo o en otra diapositiva
 * del carrusel) espera a que se vea.
 */
function useTurno(img: RefObject<HTMLImageElement | null>) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (!img.current || !admite3D()) return;
    let dead = false;
    let io: IntersectionObserver | undefined;
    let idle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = () => {
      const el = img.current;
      if (dead || !el) return;
      io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io?.disconnect(); setGo(true); } }, { threshold: 0.25 });
      io.observe(el);
    };
    const whenIdle = () => {
      if (dead) return;
      if ('requestIdleCallback' in window) idle = requestIdleCallback(watch, { timeout: 3000 });
      else timer = setTimeout(watch, 300);
    };
    const afterPhoto = () => {
      const el = img.current;
      if (dead || !el) return;
      // decode() espera a que la foto esté descargada y lista para pintarse (también si es diferida).
      if (el.complete && el.naturalWidth > 0) whenIdle();
      else el.decode().then(whenIdle, whenIdle);
    };
    if (document.readyState === 'complete') afterPhoto();
    else window.addEventListener('load', afterPhoto, { once: true });
    return () => {
      dead = true;
      window.removeEventListener('load', afterPhoto);
      if (idle !== undefined) cancelIdleCallback(idle);
      clearTimeout(timer);
      io?.disconnect();
    };
  }, [img]);
  return go;
}

type Controls = { autoRotate: boolean; autoRotateSpeed: number; enableZoom: boolean; enablePan: boolean; minPolarAngle: number; maxPolarAngle: number; addEventListener(e: string, f: () => void): void };

/** Splat de Idol (.spz comprimido): nube de gaussianas, mucho más fiel que la malla. */
function Splat({ model, img, alt, eager }: { model: string; img: string; alt: string; eager?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const pic = useRef<HTMLImageElement>(null);
  const go = useTurno(pic);
  const [shown, setShown] = useState(false);
  const { t } = useI18n();
  useEffect(() => {
    const el = root.current;
    if (!go || !el) return;
    let dead = false;
    let v: { dispose?: () => Promise<void> } | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = async () => {
      try {
        const GS = await import('@mkkellogg/gaussian-splats-3d');
        if (dead) return;
        const inst = new GS.Viewer({
          rootElement: el, cameraUp: [0, 1, 0], initialCameraPosition: [0.8, 0.27, 0.8], initialCameraLookAt: [0, 0, 0],
          sharedMemoryForWorkers: false, gpuAcceleratedSort: false, useBuiltInControls: true,
          // En pantallas táctiles (tabletas) se pinta a 1x: la nube es suave y así va más fluido.
          ignoreDevicePixelRatio: matchMedia('(pointer: coarse)').matches,
        });
        v = inst;
        // Idol entrega el coche boca abajo (el techo hacia −Y): se le da media vuelta para que gire sobre sus ruedas.
        await inst.addSplatScene(model, { format: GS.LoaderUtils.sceneFormatFromPath(model), splatAlphaRemovalThreshold: 5, showLoadingUI: false, rotation: [0, 0, 1, 0] });
        if (dead) return;
        const c = (inst as unknown as { controls?: Controls }).controls;
        if (c) {
          c.enableZoom = false; c.enablePan = false; c.minPolarAngle = 0; c.maxPolarAngle = Math.PI;
          c.autoRotate = true; c.autoRotateSpeed = 1.6;
          // Al cogerlo deja de girar solo; al soltarlo, vuelve al cabo de un momento.
          c.addEventListener('start', () => { clearTimeout(timer); c.autoRotate = false; });
          c.addEventListener('end', () => { clearTimeout(timer); timer = setTimeout(() => { c.autoRotate = true; }, 1200); });
        }
        inst.start();
        setShown(true);
      } catch {
        // Archivo ausente, formato no válido o sin GPU: se suelta el visor y se queda la foto.
        void v?.dispose?.().catch(() => {});
        v = null;
      }
    };
    void start();
    return () => { dead = true; clearTimeout(timer); void v?.dispose?.().catch(() => {}); };
  }, [model, go]);
  return (
    <>
      <img ref={pic} src={img} alt={shown ? '' : alt} className={shown ? 'gone' : undefined} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />
      <div ref={root} className={shown ? 'expo on' : 'expo'} role="img" aria-label={t('{name}: arrastra para girarlo', { name: alt })} aria-hidden={shown ? undefined : true} />
    </>
  );
}

/** Malla (.glb) del piloto anterior, con model-viewer (su código solo se descarga cuando le toca a un coche). */
function Malla({ model, img, alt, eager }: { model: string; img: string; alt: string; eager?: boolean }) {
  const pic = useRef<HTMLImageElement>(null);
  const go = useTurno(pic);
  const [viewer, setViewer] = useState(false);
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const { t } = useI18n();
  useEffect(() => {
    if (!go) return;
    let alive = true;
    import('@google/model-viewer').then(() => alive && setViewer(true)).catch(() => {});
    return () => { alive = false; };
  }, [go]);
  return (
    <>
      <img ref={pic} src={img} alt={shown ? '' : alt} className={shown ? 'gone' : undefined} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />
      {viewer && !failed && createElement('model-viewer', {
        ref: (el: HTMLElement | null) => {
          if (!el || el.dataset.on) return;
          el.dataset.on = '1';
          el.addEventListener('load', () => {
            // Pintura de coche: algo de brillo en vez del acabado mate que trae el modelo.
            const m = (el as unknown as { model?: { materials: { pbrMetallicRoughness: { setRoughnessFactor(n: number): void; setMetallicFactor(n: number): void } }[] } }).model;
            for (const x of m?.materials ?? []) { x.pbrMetallicRoughness.setRoughnessFactor(0.4); x.pbrMetallicRoughness.setMetallicFactor(0.15); }
            setShown(true);
          });
          // Archivo ausente o roto: fuera el visor, se queda la foto.
          el.addEventListener('error', () => { setShown(false); setFailed(true); });
        },
        class: shown ? 'expo on' : 'expo',
        src: model,
        alt,
        'aria-label': t('{name}: arrastra para girarlo', { name: alt }),
        'aria-hidden': shown ? undefined : 'true',
        'camera-controls': true,
        'disable-zoom': true,
        'disable-pan': true,
        'touch-action': 'pan-y',
        'auto-rotate': true,
        'auto-rotate-delay': 1200,
        'rotation-per-second': '20deg',
        'interaction-prompt': 'none',
        'shadow-intensity': '1.1',
        'shadow-softness': '0.9',
        exposure: '1.05',
        'environment-image': 'neutral',
        // sin tope vertical: se puede mirar desde arriba y desde abajo
        'min-camera-orbit': 'auto 0deg auto',
        'max-camera-orbit': 'auto 180deg auto',
        'camera-orbit': '-35deg 74deg 100%',
        'field-of-view': '26deg',
        // Ya le ha tocado (página cargada y coche en pantalla): que cargue sin esperar más.
        loading: 'eager',
      })}
    </>
  );
}
