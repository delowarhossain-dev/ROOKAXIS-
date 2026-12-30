import {defineConfig,devices} from '@playwright/test';

const basePath=(process.env.NEXT_PUBLIC_BASE_PATH||'').replace(/\/+$/,'');
export default defineConfig({
  testDir:'./e2e',
  fullyParallel:true,
  forbidOnly:!!process.env.CI,
  retries:process.env.CI?1:0,
  workers:process.env.CI?2:undefined,
  timeout:30_000,
  reporter:[['list'],['html',{outputFolder:'output/browser-report',open:'never'}]],
  outputDir:'output/browser-results',
  use:{channel:process.env.PLAYWRIGHT_CHANNEL || undefined,baseURL:`http://127.0.0.1:4173${basePath}/`,trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:[
    {name:'desktop-chromium',use:{...devices['Desktop Chrome']}},
    {name:'mobile-chromium',use:{...devices['Pixel 7']}},
  ],
  webServer:{
    command:'node scripts/serve-browser-test.mjs',
    url:`http://127.0.0.1:4173${basePath}/play/`,
    reuseExistingServer:false,
    timeout:15_000,
  },
});
