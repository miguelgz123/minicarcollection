import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const baseURL='http://127.0.0.1:3245';
export default defineConfig({
  testDir:'./pruebas/navegador',workers:1,timeout:60_000,
  outputDir:'trabajo/_pruebas/playwright',
  expect:{timeout:12000},
  reporter:'list',
  use:{
    baseURL,actionTimeout:14000,locale:'es-ES',reducedMotion:'reduce',colorScheme:'light',viewport:{width:1240,height:840},
    screenshot:'only-on-failure',trace:'retain-on-failure',
    launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)},
  },
  webServer:{
    command:'node scripts/test-web.mjs',url:baseURL+'/salud',timeout:100_000,reuseExistingServer:false,
    gracefulShutdown:{signal:'SIGTERM',timeout:6000},
  },
});
