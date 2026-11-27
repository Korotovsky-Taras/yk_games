import { defineConfig } from '@playwright/test';

// e2e-тесты запускают собранную игру (dist/) в настоящем Electron: npm run test:e2e
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  reporter: [['list']],
});
