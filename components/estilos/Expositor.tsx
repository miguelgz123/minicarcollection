'use client';

import { createElement, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/i18n';

/**
 * Expositor de portada: el coche gira solo sobre su eje y se puede girar a mano en cualquier dirección.
 * Mientras llega el modelo 3D (o si el navegador no puede pintarlo) se ve la foto recortada de siempre.
 */
export function Expositor(p: { model: string; img: string; alt: string; eager?: boolean }) {
  return p.model.endsWith('.ply') ? <Splat {...p} /> : <Malla {...p} />;
}

type Controls = { autoRotate: boolean; autoRotateSpeed: number; enableZoom: boolean; enablePan: boolean; minPolarAngle: number; maxPolarAngle: number; addEventListener(e: string, f: () => void): void };

/** Splat de Idol: nube de gaussianas, mucho más fiel que la malla. Se carga al acercarse a la pantalla. */
function Splat({ model, img, alt, eager }: { model: string; img: string; alt: string; eager?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const { t } = useI18n();
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try { if (!document.createElement('canvas').getContext('webgl2')) return; } catch { return; }
    let dead = false;
    let v: { dispose?: () => Promise<void> } | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = async () => {
      const GS = await import('@mkkellogg/gaussian-splats-3d');
      if (dead) return;
      const inst = new GS.Viewer({
        rootElement: el, cameraUp: [0, 1, 0], initialCameraPosition: [0.8, 0.27, 0.8], initialCameraLookAt: [0, 0, 0],
        sharedMemoryForWorkers: false, gpuAcceleratedSort: false, useBuiltInControls: true,
      });
      v = inst;
      try {
        // Idol entrega el coche boca abajo (el techo hacia −Y): se le da media vuelta para que gire sobre sus ruedas.
        await inst.addSplatScene(model, { format: GS.SceneFormat.Ply, splatAlphaRemovalThreshold: 5, showLoadingUI: false, rotation: [0, 0, 1, 0] });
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
      } catch { /* se queda la foto */ }
    };
    if (eager) { void start(); return () => { dead = true; clearTimeout(timer); void v?.dispose?.(); }; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); void start(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => { dead = true; io.disconnect(); clearTimeout(timer); void v?.dispose?.(); };
  }, [model, eager]);
  return (
    <>
      <img src={img} alt={shown ? '' : alt} className={shown ? 'gone' : undefined} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />
      <div ref={root} className={shown ? 'expo on' : 'expo'} role="img" aria-label={t('{name}: arrastra para girarlo', { name: alt })} />
    </>
  );
}

/** Malla (.glb) del piloto anterior, con model-viewer. */
function Malla({ model, img, alt, eager }: { model: string; img: string; alt: string; eager?: boolean }) {
  const [viewer, setViewer] = useState(false);
  const [shown, setShown] = useState(false);
  const { t } = useI18n();
  useEffect(() => {
    let alive = true;
    // Sin WebGL no hay visor: se queda la foto.
    try { if (!document.createElement('canvas').getContext('webgl2')) return; } catch { return; }
    import('@google/model-viewer').then(() => alive && setViewer(true)).catch(() => {});
    return () => { alive = false; };
  }, []);
  return (
    <>
      <img src={img} alt={shown ? '' : alt} className={shown ? 'gone' : undefined} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />
      {viewer && createElement('model-viewer', {
        ref: (el: HTMLElement | null) => {
          if (!el || el.dataset.on) return;
          el.dataset.on = '1';
          el.addEventListener('load', () => {
            // Pintura de coche: algo de brillo en vez del acabado mate que trae el modelo.
            const m = (el as unknown as { model?: { materials: { pbrMetallicRoughness: { setRoughnessFactor(n: number): void; setMetallicFactor(n: number): void } }[] } }).model;
            for (const x of m?.materials ?? []) { x.pbrMetallicRoughness.setRoughnessFactor(0.4); x.pbrMetallicRoughness.setMetallicFactor(0.15); }
            setShown(true);
          });
        },
        class: shown ? 'expo on' : 'expo',
        src: model,
        alt,
        'aria-label': t('{name}: arrastra para girarlo', { name: alt }),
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
        loading: eager ? 'eager' : 'lazy',
      })}
    </>
  );
}
