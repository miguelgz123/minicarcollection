// Página de trabajo (no es parte del producto): hoja de contactos para elegir a mano los coches de portada.
import fs from 'node:fs';
import path from 'node:path';
import { CarImage } from '@/components/CarImage';
import { carsByIds } from '@/lib/queries';

export default function HeroCandidates() {
  let ids: string[] = [];
  try { ids = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'hero-candidates.json'), 'utf8')); } catch { /* sin lista */ }
  const cars = carsByIds(ids);
  return (
    <div className="wall" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
      {cars.map((c, i) => (
        <div key={c.id} className="tile">
          <span className="tile-img"><CarImage src={c.image_url} alt={c.name} width={640} eager /></span>
          <span className="tile-cap"><b>{i} · {c.name}</b><span>{c.id}</span></span>
        </div>
      ))}
    </div>
  );
}
