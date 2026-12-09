// App del móvil (arquitectura §4.6): un contenedor nativo que abre las pantallas /m de nuestro servidor.
// La dirección del servidor va en CAP_SERVER_URL al hacer `npx cap sync`:
//   - en local, por defecto http://10.0.2.2:3210 (el ordenador visto desde el emulador de Android);
//     con un teléfono de verdad, la IP del ordenador en la red, p. ej. CAP_SERVER_URL=http://192.168.1.20:3210
//   - en producción, el dominio con https (aún no existe): CAP_ENV=production CAP_SERVER_URL=https://<dominio>
// Más en trabajo/app/entrega.md.
import fs from 'node:fs';
import type { CapacitorConfig } from '@capacitor/cli';

const url = (process.env.CAP_SERVER_URL || 'http://10.0.2.2:3210').replace(/\/+$/, '');
if (process.env.CAP_ENV === 'production' && !url.startsWith('https://')) {
  throw new Error('CAP_ENV=production necesita CAP_SERVER_URL con https://');
}
// Marca de la app en el agente de usuario: el servidor solo enseña el escáner a quien la lleva (lib/app-movil.ts).
// G164Push solo si la app lleva el archivo de Firebase; sin él, pedir permiso de avisos la cerraría.
const ua = (push: boolean) => `MiniCarCollectionApp${push ? ' G164Push' : ''}`;

const config: CapacitorConfig = {
  appId: process.env.APP_ID || 'com.minicarcollection.app',
  appName: 'Mini Car Collection',
  webDir: 'movil/www',
  server: {
    url,
    appStartPath: '/m',
    cleartext: url.startsWith('http://'),
    errorPath: 'error.html',
  },
  android: {
    appendUserAgent: ua(fs.existsSync('android/app/google-services.json')),
  },
  ios: {
    appendUserAgent: ua(fs.existsSync('ios/App/App/GoogleService-Info.plist')),
    contentInset: 'never',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#181818',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
