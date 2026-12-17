// Cada importación conserva las fichas de usuario y las demás marcas.
import { execFileSync } from 'node:child_process';
import { MARCAS } from './catalog/marcas.mjs';

for (const args of [[], ...Object.keys(MARCAS).map(key => ['--marca=' + key])]) {
  execFileSync(process.execPath, ['scripts/import-catalog.mjs', ...args], {stdio:'inherit'});
}
