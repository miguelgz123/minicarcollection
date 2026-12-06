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
  return i && i.w > 0 && i.h > 0 && i.w <= MAX_SIDE && i.h <= MAX_SIDE ? b : null;
}
