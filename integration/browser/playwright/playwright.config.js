import { defineConfig } from '@playwright/test';

const port = 43191;
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testMatch: '**/contract.pw.js',
  reporter: [['list'], ['json', { outputFile: 'test-results/summary.json' }]],
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    url,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
