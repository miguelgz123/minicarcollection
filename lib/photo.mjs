// Fotos que suben los usuarios. Llegan ya reducidas desde el navegador: WebP, o JPEG/PNG en los que no saben
// generar WebP (Safari). El archivo se guarda siempre como .webp por costumbre; al servirlo se mira qué es.

/** Bytes máximos y lado máximo en píxeles: una imagen enorme y vacía pesa poco pero bloquea al que la abre. */
const MAX_BYTES = 900_000;
const MAX_SIDE = 2000;

/** Tipo y tamaño reales de la imagen, leídos de su cabecera; null si no es una de las admitidas. @param {Buffer} b */
export function sniff(b) {
  if (b.length < 30) return null;
  const s = (/** @type {number} */ a, /** @type {number} */ z) => b.subarray(a, z).toString('latin1');
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') {
    const k = s(12, 16);
    if (k === 'VP8X') return { type: 'image/webp', w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
    if (k === 'VP8L') { const n = b.readUInt32LE(21); return { type: 'image/webp', w: (n & 0x3fff) + 1, h: ((n >>> 14) & 0x3fff) + 1 }; }
    if (k === 'VP8 ') return { type: 'image/webp', w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    return null;
  }
  if (s(0, 8) === '\x89PNG\r\n\x1a\n' && s(12, 16) === 'IHDR') return { type: 'image/png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'image/jpeg', w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

/** Lee la foto de un formulario. null si no es válida. @param {unknown} file @returns {Promise<Buffer | null>} */
export async function readPhoto(file) {
  if (!(file instanceof Blob) || file.size < 200 || file.size > MAX_BYTES) return null;
  const b = Buffer.from(await file.arrayBuffer());
  const i = sniff(b);
  return i && i.w > 0 && i.h > 0 && i.w <= MAX_SIDE && i.h <= MAX_SIDE ? stripMeta(b) : null;
}

/**
 * Quita los metadatos que pueden llevar datos personales (EXIF con la ubicación y la cámara, XMP, comentarios,
 * textos) sin tocar la imagen. El navegador ya la vuelve a dibujar en un lienzo, lo que los elimina; esto es la
 * segunda capa, por si la foto llega sin pasar por ahí. Se conserva lo que hace falta para pintarla bien
 * (JFIF, perfil de color ICC, marca Adobe del JPEG). Si la estructura no es la esperada, lo que queda se copia tal cual.
 * @param {Buffer} b @returns {Buffer}
 */
export function stripMeta(b) {
  const type = sniff(b)?.type;
  if (type === 'image/jpeg') {
    const out = [b.subarray(0, 2)];
    let i = 2;
    while (i + 4 <= b.length && b[i] === 0xff) {
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; } // relleno
      if (m === 0xda || m === 0xd9) break; // empieza la imagen (o termina): lo demás va tal cual
      const end = i + 2 + b.readUInt16BE(i + 2);
      if (end > b.length) break;
      // APP1 (EXIF, XMP), APP3–APP13, APP15 y comentarios (COM) fuera; APP0 (JFIF), APP2 (ICC) y APP14 (Adobe) se quedan.
      const drop = m === 0xfe || (m >= 0xe1 && m <= 0xef && m !== 0xe2 && m !== 0xee);
      if (!drop) out.push(b.subarray(i, end));
      i = end;
    }
    out.push(b.subarray(i));
    return Buffer.concat(out);
  }
  if (type === 'image/png') {
    const out = [b.subarray(0, 8)];
    let i = 8;
    while (i + 12 <= b.length) {
      const end = i + 12 + b.readUInt32BE(i);
      if (end > b.length) break;
      const k = b.subarray(i + 4, i + 8).toString('latin1');
      if (!['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(k)) out.push(b.subarray(i, end));
      i = end;
    }
    out.push(b.subarray(i));
    return Buffer.concat(out);
  }
  if (type === 'image/webp') {
    const out = [Buffer.from(b.subarray(0, 12))];
    let i = 12;
    while (i + 8 <= b.length) {
      const size = b.readUInt32LE(i + 4);
      const end = Math.min(b.length, i + 8 + size + (size & 1));
      const k = b.subarray(i, i + 4).toString('latin1');
      if (k === 'VP8X') {
        const c = Buffer.from(b.subarray(i, end));
        c[8] &= ~0x0c; // ya no hay EXIF (0x08) ni XMP (0x04)
        out.push(c);
      } else if (k !== 'EXIF' && k !== 'XMP ') out.push(b.subarray(i, end));
      i = end;
    }
    out.push(b.subarray(i));
    const r = Buffer.concat(out);
    r.writeUInt32LE(r.length - 8, 4);
    return r;
  }
  return b;
}
