// Foto del escáner y lista de la colección del prototipo móvil. Todo se queda en el propio teléfono
// (sessionStorage): en esta demo la foto no se envía a ningún sitio salvo que se publique un anuncio con ella.

export const FOTO_KEY = 'mv-foto';
export const LISTA_KEY = 'mv-coleccion';
export const BIENVENIDA_KEY = 'mv-bienvenida';

/**
 * Redibuja la imagen en un lienzo de 1200 px como mucho. Al redibujarla se pierden sus datos ocultos (EXIF),
 * entre ellos la ubicación GPS: lo que se guarda son solo los píxeles.
 */
export async function reduce(src: HTMLVideoElement | Blob, max = 1200): Promise<string> {
  const img = src instanceof Blob ? await createImageBitmap(src) : src;
  const w = img instanceof HTMLVideoElement ? img.videoWidth : img.width;
  const h = img instanceof HTMLVideoElement ? img.videoHeight : img.height;
  const k = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * k);
  canvas.height = Math.round(h * k);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function saveFoto(dataUrl: string) {
  try { sessionStorage.setItem(FOTO_KEY, dataUrl); } catch { /* sin espacio: se sigue sin foto */ }
}
export const readFoto = () => { try { return sessionStorage.getItem(FOTO_KEY); } catch { return null; } };

/** De la foto guardada a un archivo para el formulario del anuncio. */
export async function fotoFile(dataUrl: string) {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], 'foto.jpg', { type: blob.type || 'image/jpeg' });
}

export type Escaneado = { id: string; name: string; year: number | null; series: string | null; image_url: string | null; color: string | null; modo: string };

export function readLista(): Escaneado[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(LISTA_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
export function saveLista(l: Escaneado[]) {
  try { sessionStorage.setItem(LISTA_KEY, JSON.stringify(l.slice(0, 500))); } catch { /* sin espacio */ }
}
