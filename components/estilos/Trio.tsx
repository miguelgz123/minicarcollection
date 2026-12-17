'use client';

import Link from 'next/link';
import { fitsBlister } from '@/lib/blister.mjs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/i18n';

/** Un modelo de la ruleta: su ficha, la foto de su blíster con la silueta del cartón (lib/site.ts, TRIO), el nombre y
 *  una línea corta debajo (año · marca). */
export type TrioItem = { id: string; href: string; photos: string[]; code: string; h: number; path: string; car: string; bub: [number, number, number, number]; name: string; sub: string };

// Relieve del blíster, en capas apiladas (todo en proporción al ancho del cartón, --w): canto del cartón, coche y plástico.
const CANTO = [1, 2, 3, 4, 5, 6, 7];
const COCHE = Array.from({ length: 16 }, (_, i) => i / 15);
const PLASTICO = Array.from({ length: 12 }, (_, i) => i / 11);

const EVERY = 5000;
const TURN = 900; // lo que dura el giro en CSS (.trio-it, transition: transform .9s)

/**
 * Ruleta de modelos en abanico (Miguel, 11 dic): tres blísteres verticales, el del centro recto y delante y los de los
 * lados inclinados hacia fuera (el semicírculo gris que había detrás se quitó el mismo día). Todos giran alrededor del
 * mismo punto, muy por debajo, así que al cambiar de modelo el abanico gira como una rueda. Cada uno es la foto
 * de un blíster real recortada por su silueta (Miguel, 16 dic; antes eran cartones dibujados), y encima, en
 * relieve de verdad, el coche (la foto apilada por su contorno) dentro de una burbuja de plástico con paredes.
 *
 * - Clic (o Intro/Espacio) en un modelo de detrás: pasa al frente. Los de detrás son botones con nombre («Ver …»).
 * - Clic en el del frente: abre su ficha. En el móvil también se puede deslizar.
 * - Gira solo hasta que alguien lo toca; se para con el ratón encima, con el foco dentro, fuera de la pantalla o si el
 *   sistema pide menos movimiento (entonces tampoco hay animación de giro).
 * - Mientras gira (y si se pulsa varias veces seguidas, hasta que para) los nombres se esconden y el cartón que pasa de
 *   un lado al otro por detrás del del frente va invisible: así nunca se ven tres cartones ni tres nombres amontonados.
 * No depende de la cabecera en la que va: es una pieza suelta que se puede poner en cualquier otra disposición.
 */
export function Trio({ items, label, initialNight=false }: { items: TrioItem[]; label: string; initialNight?: boolean }) {
  const { t } = useI18n();
  const [at, setAt] = useState(initialNight?2:0);
  // Solo se prueba otra resolución de la misma fotografía. Nunca se sustituye el cartón.
  const [images,setImages] = useState<Record<string,{index:number;loaded:boolean}>>({});
  const result = (id:string,index:number,loaded:boolean) => setImages(prev=>{
    const current=prev[id];
    if ((current?.index??0)!==index || current?.loaded) return prev;
    return {...prev,[id]:{index:loaded?index:index+1,loaded}};
  });
  const [from, setFrom] = useState(at);
  const [turning, setTurning] = useState(false);
  const stop = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [auto, setAuto] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef(false);
  const swipe = useRef<{ x: number; done: boolean } | null>(null);
  const hits = useRef<(HTMLElement | null)[]>([]);
  const focusFront = useRef(false);
  const n = items.length;
  const unavailable=items.every(item=>(images[item.id]?.index??0)>=item.photos.length);

  // Las dos composiciones de portada. Al girar a mano siempre prevalece la elección del visitante.
  useEffect(()=>{
    if(!auto) return;
    const root=document.documentElement;
    let last:boolean|undefined;
    const arrange=()=>{
      const dark=root.classList.contains('noche');
      if(last===dark) return;
      last=dark;
      setAt(dark?2:0);
    };
    arrange();
    const observer=new MutationObserver(arrange);
    observer.observe(root,{attributes:true,attributeFilter:['class']});
    return ()=>observer.disconnect();
  },[auto]);

  // Cada cambio recuerda de dónde venía (para saber qué cartón cruza por detrás) y marca el giro hasta que acaba.
  const go = useCallback((to: (a: number) => number) => {
    setAt((a) => { const b = to(a); if (b !== a) setFrom(a); return b; });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setTurning(true);
    clearTimeout(stop.current);
    stop.current = setTimeout(() => setTurning(false), TURN);
  }, []);
  const turn = useCallback((d: number) => go((a) => (a + d + n) % n), [go, n]);
  // byKey: si se ha girado con el teclado, el foco pasa al enlace del nuevo modelo del frente (el botón desaparece).
  const pick = (i: number, byKey = false) => { setAuto(false); focusFront.current = byKey; go(() => i); };
  useEffect(() => () => clearTimeout(stop.current), []);

  useEffect(() => {
    if (!focusFront.current) return;
    focusFront.current = false;
    hits.current[at]?.focus();
  }, [at]);

  useEffect(() => {
    const el = box.current;
    if (!el || unavailable || !auto || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let seen = true;
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    io.observe(el);
    const id = setInterval(() => { if (seen && !hold.current && document.visibilityState === 'visible') turn(1); }, EVERY);
    return () => { clearInterval(id); io.disconnect(); };
  }, [auto, turn, unavailable]);

  // El cartón del frente se inclina un poco hacia el ratón.
  const lean = (e: React.PointerEvent) => {
    const el = box.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5) * 2));
    el.style.setProperty('--py', String(((e.clientY - r.top) / r.height - 0.5) * 2));
    el.classList.add('lean');
  };
  const rest = () => { hold.current = false; box.current?.classList.remove('lean'); };

  if (unavailable) return <div className="trio-links" role="group" aria-label={label}>
    {[items[(at+n-1)%n],items[at],items[(at+1)%n]].map(item=><Link key={item.id} href={item.href}>
      <small>{item.sub} · {item.code}</small><strong>{item.name}</strong>
    </Link>)}
    <button className="link" onClick={()=>setImages({})}>{t('Volver a cargar las fotos originales')}</button>
  </div>;

  return (
    <div className={`trio${turning ? ' gira' : ''}`} role="group" aria-roledescription={t('carrusel')} aria-label={label} ref={box}
      onPointerMove={lean} onPointerEnter={(e) => { if (e.pointerType === 'mouse') hold.current = true; }} onPointerLeave={rest}
      onFocus={() => { hold.current = true; }} onBlur={rest}>
      <div className="trio-stage"
        onTouchStart={(e) => { swipe.current = { x: e.touches[0].clientX, done: false }; }}
        onTouchMove={(e) => {
          const s = swipe.current;
          const dx = s ? e.touches[0].clientX - s.x : 0;
          if (s && !s.done && Math.abs(dx) > 40) { s.done = true; setAuto(false); turn(dx < 0 ? 1 : -1); }
        }}>
        {items.map((c, i) => {
          const pos = (i - at + n) % n;
          const was = (i - from + n) % n;
          // pasa de un lado al otro (p1 ↔ p2): giraría por delante del cartón del frente
          const cross = turning && pos !== 0 && was !== 0 && pos !== was;
          const ref = (el: HTMLElement | null) => { hits.current[i] = el; };
          const sil = `url(#sil-${c.id})`;
          const car = `url(#car-${c.id})`;
          const [x, y, w, h] = c.bub;
          const index=images[c.id]?.index??0;
          const src=c.photos[index];
          const loaded=images[c.id]?.loaded;
          const checkPhoto=(el:HTMLImageElement)=>result(c.id,index,fitsBlister(el.naturalWidth,el.naturalHeight,c.h));
          const caja = { left: `${(x / 542) * 100}%`, top: `${(y / c.h) * 100}%`, width: `${(w / 542) * 100}%`, height: `${(h / c.h) * 100}%` };
          // Siempre el mismo contenedor (para que el giro se anime); solo cambia el control que lleva encima.
          return (
            <div key={c.id} className={`trio-it p${pos}${cross ? ' cruza' : ''}`}>
              {src ? <div className="bl" aria-hidden={pos ? true : undefined}>
                <svg className="bl-sil" aria-hidden="true">
                  <clipPath id={`sil-${c.id}`} clipPathUnits="objectBoundingBox">
                    <path clipRule="evenodd" d={c.path} transform={`scale(${1/542} ${1/c.h})`}/>
                  </clipPath>
                  <clipPath id={`car-${c.id}`} clipPathUnits="objectBoundingBox">
                    <path d={c.car} transform={`scale(${1/542} ${1/c.h})`}/>
                  </clipPath>
                </svg>
                <div className="bl-giro" data-loaded={loaded?'1':'0'}>
                  {CANTO.map((k) => <i key={k} className="bl-canto" style={{ clipPath: sil, transform: `translateZ(${-k}px)` }} />)}
                  <span className="bl-foto">
                    <img key={src} src={src} alt={c.name+' · '+c.code} draggable={false} fetchPriority={pos===0?'high':undefined}
                      decoding="async" referrerPolicy="no-referrer" style={{clipPath:sil}}
                      onLoad={e=>checkPhoto(e.currentTarget)} onError={()=>result(c.id,index,false)}
                      ref={el=>{if(el?.complete && !loaded) checkPhoto(el);}}/>
                  </span>
                  <i className="bl-luz" style={{ clipPath: sil }} />
                  <i className="bl-base" style={caja} />
                  <span className="bl-sombra"><i style={{ clipPath: car }} /></span>
                  {loaded && COCHE.map(k=>{
                    const style={clipPath:car,transform:`translateZ(calc(var(--w) * ${(0.012+k*0.145).toFixed(4)}))`};
                    const cls=k===1?'bl-coche':'bl-coche lado';
                    return <img key={k} className={cls} src={src} referrerPolicy="no-referrer" alt="" draggable={false} decoding="async" style={style}/>;
                  })}
                  {/* el plástico se estrecha y se redondea hacia delante, como una burbuja moldeada */}
                  {PLASTICO.map((k) => <i key={k} className={k === 1 ? 'bl-cara' : 'bl-pared'} style={{ ...caja, transform: `translateZ(calc(var(--w) * ${(k * 0.205).toFixed(4)})) scale(${(1 - 0.05 * k ** 4).toFixed(4)}, ${(1 - 0.09 * k ** 4).toFixed(4)})` }} />)}
                </div>
              </div> : <div className="trio-missing"><strong>{c.code}</strong><span>{t('Foto no disponible')}</span></div>}
              <p className="trio-cap" aria-hidden={pos ? true : undefined}><strong>{c.name}</strong>{c.sub && <span>{c.sub}</span>}</p>
              {pos === 0 ? (
                <Link ref={ref} href={c.href} className="trio-hit" aria-label={c.name} draggable={false}
                  onClick={(e) => { if (swipe.current?.done) e.preventDefault(); swipe.current = null; }} />
              ) : (
                <button ref={ref} type="button" className="trio-hit" aria-label={t('Ver {name}', { name: c.name })}
                  onClick={(e) => { const sw = swipe.current?.done; swipe.current = null; if (!sw) pick(i, e.detail === 0); }} />
              )}
            </div>
          );
        })}
      </div>
      {/* Al girar a mano se anuncia el modelo que queda delante. */}
      <p className="fe-sr" aria-live="polite">{auto ? '' : items[at].name}</p>
    </div>
  );
}
