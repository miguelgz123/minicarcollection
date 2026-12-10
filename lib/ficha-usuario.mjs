// Validación de la ficha mínima que un coleccionista añade a mano (app/marca-actions.ts) y su retirada por moderación.
// Sin Next, para poder probarlo solo (pruebas/auto/marcas.test.mjs).

import { escalaValida, marcaValida } from './marcas.mjs';

/** Escala grande (1:18, 1:24, 1:43…): no es un coche de bolsillo y va a «otros», igual que en el importador. */
export const escalaGrande = (s) => { const n = Number(String(s ?? '').split(':')[1]); return n > 0 && n < 50; };

/**
 * Texto de una línea escrito por un usuario. Quita lo mismo que cleanText (lib/posts.ts), que la acción aplica antes:
 * caracteres de control, de anchura cero y de cambio de dirección (los que sirven para disfrazar un texto). Además,
 * todo en una línea.
 * @param {unknown} s
 */
export const linea = (s) => String(s ?? '')
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
  .replace(/\s+/g, ' ').trim();

/**
 * @param {{ marca?: string, nombre?: string, referencia?: string, anio?: string, escala?: string }} d
 * @param {number} [hoy] año actual (para las pruebas)
 * @returns {{ error: string } | { marca: string, nombre: string, referencia: string|null, ref: string|null, anio: number|null, escala: string|null, kind: 'car'|'other' }}
 */
export function fichaUsuario(d, hoy = new Date().getFullYear()) {
  const marca = marcaValida(d.marca);
  if (!marca) return { error: 'marca' };
  const nombre = linea(d.nombre);
  if (nombre.length < 2 || nombre.length > 120) return { error: 'nombre' };
  const referencia = linea(d.referencia) || null;
  if (referencia && referencia.length > 40) return { error: 'referencia' };
  const a = String(d.anio ?? '').trim();
  const anio = a ? Number(a) : null;
  if (anio !== null && !(Number.isInteger(anio) && anio >= 1900 && anio <= hoy + 2)) return { error: 'anio' };
  const e = String(d.escala ?? '').trim();
  const escala = e ? escalaValida(e) : null;
  if (e && !escala) return { error: 'escala' };
  // La referencia solo cuenta como clave única (maker, maker_ref) si es limpia: así una errata con espacios o
  // comentarios no bloquea a quien luego la escriba bien.
  const ref = referencia && /^[A-Za-z0-9-]{3,24}$/.test(referencia) ? referencia.toUpperCase() : null;
  return { marca, nombre, referencia, ref, anio, escala, kind: escala && escalaGrande(escala) ? 'other' : 'car' };
}

/**
 * Moderación («Retirar la ficha», app/account-actions.ts): retira una ficha aportada por un coleccionista. Solo actúa
 * si la ficha sigue siendo de ese autor (cars.added_by), igual que con las publicaciones. Recibe la base abierta para
 * poder probarlo sin Next; hay que llamarla dentro de una transacción.
 * - Si nadie más la usa (ni anuncios, ni tratos, ni el garaje de otro usuario), la ficha desaparece con lo que
 *   colgaba de ella: la entrada del garaje del autor (se devuelve su id para quitar la foto), deseos, listas, precios.
 * - Si la usa alguien más, se vacía: queda «Ficha retirada», sin referencia ni datos, fuera del buscador.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} rid  cars.rid de la ficha (lo que guarda la denuncia en target_id)
 * @param {number} autorId  usuario denunciado (reports.about_user_id)
 * @returns {{ hecho: 'borrada'|'vaciada'|null, fotos: number[] }}
 */
export function retirarFicha(db, rid, autorId) {
  const q = (sql, ...p) => db.prepare(sql).run(...p);
  const c = /** @type {{ id: string } | undefined} */ (db.prepare('SELECT id FROM cars WHERE rid = ? AND added_by = ?').get(rid, autorId));
  if (!c) return { hecho: null, fotos: [] };
  const n = (sql) => Number(/** @type {{ n: number }} */ (db.prepare(sql).get(c.id, autorId)).n);
  const otros = n('SELECT (SELECT COUNT(*) FROM listings WHERE car_id = ?1) + (SELECT COUNT(*) FROM deals WHERE car_id = ?1) + (SELECT COUNT(*) FROM garage WHERE car_id = ?1 AND user_id != ?2) n');
  q('DELETE FROM cars_fts WHERE rowid = ?', rid);
  if (otros) {
    q(`UPDATE cars SET name = 'Ficha retirada', casting = 'Ficha retirada', toy_number = NULL, maker_ref = NULL, series = NULL,
       series_number = NULL, collector_number = NULL, color = NULL, tampo = NULL, notes = NULL, image_url = NULL, brand = NULL WHERE rid = ?`, rid);
    return { hecho: 'vaciada', fotos: [] };
  }
  const fotos = /** @type {{ id: number }[]} */ (db.prepare('SELECT id FROM garage WHERE car_id = ? AND photo IS NOT NULL').all(c.id)).map((g) => g.id);
  q('DELETE FROM garage WHERE car_id = ?', c.id);
  q('DELETE FROM wishlist WHERE car_id = ?', c.id);
  q('DELETE FROM list_items WHERE car_id = ?', c.id);
  q('DELETE FROM price_cache WHERE car_id = ?', c.id);
  q('UPDATE posts SET car_id = NULL WHERE car_id = ?', c.id);
  q('UPDATE suggestions SET car_id = NULL WHERE car_id = ?', c.id);
  q('DELETE FROM cars WHERE rid = ?', rid);
  return { hecho: 'borrada', fotos };
}
