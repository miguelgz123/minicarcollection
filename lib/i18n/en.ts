// Diccionario de inglés: la clave es la frase en español tal y como aparece en el código.
// Está partido por zonas de la web para que sea manejable; aquí solo se juntan.
import { BASE } from './en/base';
import { CATALOG } from './en/catalog';
import { GARAGE } from './en/garage';
import { DEALS } from './en/deals';
import { LEGAL_UI } from './en/legal';
import { SOCIAL } from './en/social';
import { HOME_UI } from './en/home';
import { ACCOUNT } from './en/account';
import { ESTILOS_UI } from './en/estilos';
import { MOVIL } from './en/movil';
import { ESCANER } from './en/escaner';

export const EN: Record<string, string> = { ...BASE, ...CATALOG, ...GARAGE, ...DEALS, ...LEGAL_UI, ...SOCIAL, ...ESTILOS_UI, ...ACCOUNT, ...HOME_UI, ...MOVIL, ...ESCANER };
