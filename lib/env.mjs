// Para los guiones que se lanzan con `node` (copias, importar el catálogo): leen la misma configuración que la web.
// Lo que ya venga en el entorno manda sobre el archivo. En local el archivo no existe y no pasa nada.
import fs from 'node:fs';
import path from 'node:path';

const file = path.join(import.meta.dirname, '..', '.env.production.local');
if (fs.existsSync(file)) process.loadEnvFile(file);
