'use client';

// Página de evaluación (no forma parte del producto): compara, para la misma foto, el splat de Idol
// con la malla del piloto anterior (TripoSR). Los ficheros están en public/dev/, fuera del repositorio.
import { useEffect, useRef, useState } from 'react';
import { ModelViewer } from '@/components/Model3D';

const VIEWS: Record<string, [number, number, number]> = {
  'Tres cuartos': [0.95, 0.45, 0.95],
  'Otro lado': [-0.95, 0.45, -0.95],
  Lateral: [1.4, 0.15, 0],
  Frontal: [0, 0.2, 1.5],
  'Desde abajo': [0.7, -0.9, 0.7],
};

export default function SplatTest() {
  const root = useRef<HTMLDivElement>(null);
  const viewer = useRef<{ camera: { position: { set(x: number, y: number, z: number): void }; lookAt(x: number, y: number, z: number): void }; controls?: { update(): void } } | null>(null);
  const [status, setStatus] = useState('Cargando el splat…');
  const up = typeof window !== 'undefined' && new URLSearchParams(location.search).get('up') === '-1' ? -1 : 1;

  useEffect(() => {
    let dead = false;
    let v: { dispose?: () => Promise<void> } | null = null;
    (async () => {
      const GS = await import('@mkkellogg/gaussian-splats-3d');
      if (dead || !root.current) return;
      const inst = new GS.Viewer({
        rootElement: root.current,
        cameraUp: [0, up, 0],
        initialCameraPosition: VIEWS['Tres cuartos'],
        initialCameraLookAt: [0, 0, 0],
        sharedMemoryForWorkers: false,
        gpuAcceleratedSort: false,
      });
      v = inst;
      try {
        await inst.addSplatScene('/dev/idol-121.ply', { format: GS.SceneFormat.Ply, splatAlphaRemovalThreshold: 5, showLoadingUI: false });
        inst.start();
        viewer.current = inst;
        (window as unknown as { __splat: unknown }).__splat = inst;
        setStatus('');
      } catch (e) {
        setStatus('No se pudo cargar: ' + (e instanceof Error ? e.message : String(e)));
      }
    })();
    return () => { dead = true; void v?.dispose?.(); };
  }, [up]);

  const go = (p: [number, number, number]) => {
    const c = viewer.current;
    if (!c) return;
    c.camera.position.set(p[0], p[1] * up, p[2]);
    c.camera.lookAt(0, 0, 0);
    c.controls?.update();
  };

  return (
    <>
      <h1>Comparativa 3D: Nissan Silvia</h1>
      <p className="muted">Misma foto de entrada. Izquierda: foto. Centro: Idol (splat). Derecha: piloto anterior (TripoSR, malla).</p>
      <p className="sortbar">{Object.entries(VIEWS).map(([k, p]) => <a key={k} href="#" onClick={(e) => { e.preventDefault(); go(p); }}>{k}</a>)}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, .6fr) minmax(0, 1.4fr) minmax(0, 1.4fr)', gap: 12, alignItems: 'start' }}>
        <div className="detail-img" style={{ aspectRatio: '1' }}><img src="/dev/source-121.webp" alt="Foto de entrada" className="cut" style={{ position: 'static', maxWidth: '100%' }} /></div>
        <div>
          <div ref={root} className="viewer3d" style={{ height: 300, aspectRatio: 'auto', position: 'relative', overflow: 'hidden' }} />
          {status && <p className="muted small">{status}</p>}
        </div>
        <ModelViewer src="/dev/triposr-121.glb" alt="Malla del piloto anterior" />
      </div>
    </>
  );
}
