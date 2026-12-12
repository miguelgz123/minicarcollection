import fs from 'node:fs';
const f = 'app/m/coche/[id]/page.tsx';
let s = fs.readFileSync(f, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('falta: ' + a.slice(0, 70)); s = s.replace(a, b); };
rep(`import { CarImage } from '@/components/CarImage';\n`, `import { FotosFicha } from '@/components/FotosFicha';\nimport { fotosFicha } from '@/lib/fotos.mjs';\nimport { wikiDeUrl } from '@/lib/marcas.mjs';\n`);
rep(`  const inCart = user ? cartIds(db, user.id) : new Set<number>();\n`, `  const inCart = user ? cartIds(db, user.id) : new Set<number>();
  // En su blíster y fuera, con el crédito de cada foto (lib/fotos.mjs).
  const fotos = fotosFicha(db, car).map((f) => ({ ...f, wiki: wikiDeUrl(f.page_url) }));
`);
rep(`      <div className="mv-stage">
        <CarImage src={car.image_url} alt={car.name} color={car.color} width={900} eager />
        <TierBadge tier={car.tier} />
      </div>`, `      <FotosFicha fotos={fotos} alt={car.name} color={car.color} width={900} eager stageClass="mv-stage">
        <TierBadge tier={car.tier} />
      </FotosFicha>`);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
