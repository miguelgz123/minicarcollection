import fs from 'node:fs';
const f = 'components/CarImage.tsx';
let s = fs.readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('falta: ' + a.slice(0, 60)); s = s.replace(a, b); };
rep(`/** Las fotos propias (/foto/…) ya llegan recortadas y sin fondo. */
const isOwn = (url: string) => url.startsWith('/foto/');`,
`/** Las fotos propias (/foto/…) ya llegan recortadas y sin fondo. */
const isOwn = (url: string) => url.startsWith('/foto/');
/** Foto vertical (un blíster en su cartón): se enseña entera, sin recortar ni quitarle el fondo. */
const esVertical = (el: HTMLImageElement) => el.naturalHeight > el.naturalWidth * 1.1;`);
rep(`export function CarImage({ src, alt, color, width = 420, eager }: { src?: string | null; alt: string; color?: string | null; width?: number; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);`,
`/**
 * \`vertical\`: la foto es de un blíster (o se sabe que es vertical): no se le quita el fondo y lleva la clase \`vert\`
 * para que las tarjetas la enseñen entera (object-fit: contain) en vez de recortarla. Sin el dato, se mira al cargar.
 */
export function CarImage({ src, alt, color, width = 420, eager, vertical }: { src?: string | null; alt: string; color?: string | null; width?: number; eager?: boolean; vertical?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [vert, setVert] = useState(!!vertical);`);
rep(`    if (el && el.complete) el.naturalWidth === 0 ? setFailed(true) : setLoaded(true);
  }, [src]);`,
`    setVert(!!vertical);
    if (el && el.complete) {
      if (el.naturalWidth === 0) setFailed(true);
      else { setLoaded(true); if (esVertical(el)) setVert(true); }
    }
  }, [src, vertical]);`);
rep(`  // Cuando la foto entra en pantalla se le quita el fondo (o se recupera el recorte ya guardado).
  useEffect(() => {
    setCut(null);
    const el = ref.current;
    if (!src || !el || isOwn(src) || typeof IntersectionObserver === 'undefined') return;`,
`  // Cuando la foto entra en pantalla se le quita el fondo (o se recupera el recorte ya guardado). A las verticales
  // (blíster) no: el recorte se comería el cartón. Por eso se espera a saber sus medidas.
  useEffect(() => {
    setCut(null);
    const el = ref.current;
    if (!src || !el || isOwn(src) || vert || !loaded || typeof IntersectionObserver === 'undefined') return;`);
rep(`    return () => { alive = false; io.disconnect(); };
  }, [src]);`,
`    return () => { alive = false; io.disconnect(); };
  }, [src, vert, loaded]);`);
rep(`        className={clean ? 'cut' : undefined}`, `        className={clean ? 'cut' : vert ? 'vert' : undefined}`);
rep(`        onLoad={() => setLoaded(true)}`, `        onLoad={(e) => { setLoaded(true); if (!cut && esVertical(e.currentTarget)) setVert(true); }}`);
fs.writeFileSync(f, s);
