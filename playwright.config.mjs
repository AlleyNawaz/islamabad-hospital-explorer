import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const BRAVE_MAC_PATH = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
const CHROME_MAC_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function detectChromiumExecutable() {
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH && fs.existsSync(process.env.PLAYWRIGHT_EXECUTABLE_PATH)) {
    return process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  }
  if (fs.existsSync(CHROME_MAC_PATH)) {
    return CHROME_MAC_PATH;
  }
  if (fs.existsSync(BRAVE_MAC_PATH)) {
    return BRAVE_MAC_PATH;
  }
  return undefined;
}

const executablePath = detectChromiumExecutable();

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:8124',
    headless: true,
    launchOptions: executablePath ? { executablePath } : {}
  },
  webServer: {
    command: 'python3 -m http.server 8124 --bind 127.0.0.1',
    url: 'http://127.0.0.1:8124/',
    reuseExistingServer: !process.env.CI,
    timeout: 15000
  }
});
