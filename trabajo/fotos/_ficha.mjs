import fs from 'node:fs';
const f = 'app/coche/[id]/page.tsx';
let s = fs.readFileSync(f, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
const rep = (a, b) => { if (!s.includes(a)) throw new Error('falta: ' + a.slice(0, 70)); s = s.replace(a, b); };
rep(`import { CarImage } from '@/components/CarImage';\n`, `import { CarImage } from '@/components/CarImage';\nimport { FotosFicha } from '@/components/FotosFicha';\nimport { fotosFicha } from '@/lib/fotos.mjs';\n`);
rep(`  const wiki = wikiDeUrl(car.source_url);\n`, `  const wiki = wikiDeUrl(car.source_url);
  // Fotos de la ficha (car_photos): en su blíster y fuera, cada una con su crédito. Sin ellas, la imagen de siempre.
  const fotos = fotosFicha(db, car).map((f) => ({ ...f, wiki: wikiDeUrl(f.page_url) }));
  const conCredito = fotos.some((f) => f.page_url);
`);
rep(`          <div className="fc-stage detail-img">
            {car.year && <span className="fc-year" aria-hidden="true">{car.year}</span>}
            <CarImage src={car.image_url} alt={car.name} color={car.color} width={1100} eager />
            <TierBadge tier={car.tier} />
          </div>`,
`          <FotosFicha fotos={fotos} alt={car.name} color={car.color} width={1100} eager stageClass="fc-stage detail-img">
            {car.year && <span className="fc-year" aria-hidden="true">{car.year}</span>}
            <TierBadge tier={car.tier} />
          </FotosFicha>`);
rep(`{car.source_url && <span>{t('Datos y foto:')} <a`, `{car.source_url && <span>{t(conCredito ? 'Datos:' : 'Datos y foto:')} <a`);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, "\r\n") : s);
