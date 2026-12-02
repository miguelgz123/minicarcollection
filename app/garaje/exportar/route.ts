import { requireUser } from '@/lib/auth';
import { garageOf } from '@/lib/queries';
import { TIER_LABEL } from '@/lib/format';
import { i18n } from '@/lib/i18n';

/** Descarga la colección propia como CSV (se abre en Excel, Numbers o Hojas de cálculo). */
export async function GET() {
  const user = await requireUser('/garaje');
  const { t, locale } = await i18n();
  // Excel en español separa por punto y coma y usa coma decimal.
  const es = locale === 'es';
  const sep = es ? ';' : ',';
  const cell = (v: string | number | null | undefined) => {
    let s = v == null ? '' : typeof v === 'number' ? (es ? String(v).replace('.', ',') : String(v)) : v;
    // Una celda que empieza por = + - @ se interpretaría como fórmula al abrirla.
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return s.includes(sep) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ['Nombre', 'Modelo', 'Año', 'Serie', 'Número', 'Color', 'Tipo', 'Unidades', 'Estado', 'Formato', 'Pagado', 'Nota', 'Añadido', 'Referencia'].map((h) => t(h));
  const rows = garageOf(user.id, 'nombre').map((i) => [
    i.name, i.casting, i.year, i.series, i.series_number ?? i.collector_number, i.color, t(TIER_LABEL[i.tier] ?? i.tier),
    i.qty, t(i.condition), t(i.packaging), i.paid, i.note, i.added_at.slice(0, 10), i.toy_number,
  ]);
  const csv = '﻿' + [head, ...rows].map((r) => r.map(cell).join(sep)).join('\r\n') + '\r\n';
  const file = `garaje-${user.username.replace(/[^\w-]/g, '_')}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${file}"`, 'Cache-Control': 'no-store' },
  });
}
