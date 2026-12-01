// Genera un catálogo de muestra mínimo (sin fotos) para desarrollar sin el catálogo completo.
import fs from 'node:fs';
const rows = [
  ['Custom Camaro', 1968, 'Original 16', 'Spectraflame Blue'],
  ['Custom Volkswagen', 1968, 'Original 16', 'Spectraflame Aqua'],
  ['Deora', 1968, 'Original 16', 'Spectraflame Red'],
  ['Beatnik Bandit', 1968, 'Original 16', 'Spectraflame Gold'],
  ['Twin Mill', 1969, 'Mainline', 'Spectraflame Green'],
  ['Volkswagen Beach Bomb', 1969, 'Mainline', 'Spectraflame Pink'],
  ['Red Baron', 1970, 'Mainline', 'Spectraflame Red'],
  ['Rodger Dodger', 1974, 'Flying Colors', 'Enamel Plum'],
  ["'57 Chevy", 1977, 'Flying Colors', 'Red'],
  ['Hot Bird', 1978, 'Mainline', 'Black'],
  ["'32 Ford Vicky", 1989, 'Mainline', 'Yellow'],
  ['Purple Passion', 1990, 'Mainline', 'Metalflake Purple'],
  ["'63 Split Window", 1995, 'Treasure Hunt Series', 'Metalflake Blue'],
  ['Volkswagen Drag Bus', 1996, 'First Editions', 'Metalflake Blue'],
  ['Way 2 Fast', 1997, 'First Editions', 'Orange'],
  ['Nissan Skyline GT-R (R34)', 2002, 'First Editions', 'Silver'],
  ['Bone Shaker', 2006, 'First Editions', 'Flat Black'],
  ["'67 Camaro", 2010, 'Super Treasure Hunt', 'Spectraflame Green'],
  ['Datsun Bluebird 510', 2013, 'HW Showroom', 'Blue'],
  ["'55 Chevy Bel Air Gasser", 2014, 'Red Line Club', 'Spectraflame Candy Striper Pink'],
  ['Porsche 934 Turbo RSR', 2016, 'Car Culture: Euro Style', 'Orange'],
  ['Honda Civic EF', 2018, 'HW Speed Graphics', 'White'],
  ["'71 Datsun 510", 2019, 'Super Treasure Hunt', 'Spectraflame Green'],
  ['Toyota Supra', 2020, 'Fast & Furious Premium', 'Orange'],
  ['McLaren F1', 2021, 'HW Exotics', 'Papaya Orange'],
  ['Lamborghini Countach LP 5000 QV', 2022, 'Car Culture: Speed Machines', 'White'],
  ['Nissan Skyline GT-R (BNR32)', 2023, 'Treasure Hunt', 'Gray'],
  ['Mazda RX-7 FD', 2024, 'HW J-Imports', 'Yellow'],
  ['Ford Bronco R', 2025, 'Baja Blazers', 'Red'],
  ['BMW M3 E30', 2026, 'HW Turbo', 'White'],
];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
fs.mkdirSync('data/sample', { recursive: true });
fs.writeFileSync('data/sample/versions.ndjson', rows.map(([name, year, series, color]) => JSON.stringify({
  id: `sample-${slug(name)}-${year}`, casting: name, name, year, series, color,
})).join('\n') + '\n');
console.log(rows.length, 'coches de muestra');
