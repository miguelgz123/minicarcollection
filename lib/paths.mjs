// Dónde viven los datos: la base (app.db), las fotos (uploads/), los modelos 3D (3d/) y los correos de prueba (outbox/).
// En local es la carpeta data/ del proyecto; en el servidor, DATA_DIR apunta al disco persistente.
import path from 'node:path';

export const dataDir = () => process.env.DATA_DIR ? path.resolve(/* turbopackIgnore: true */ process.env.DATA_DIR) : path.join(/* turbopackIgnore: true */ process.cwd(), 'data');
/** @param {...string} parts */
export const dataPath = (...parts) => path.join(dataDir(), ...parts);
