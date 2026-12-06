import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
const require = createRequire(import.meta.url);
export async function launchBrowser() {
  const {
    chromium
  } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const options = executablePath ? {
    executablePath
  } : existsSync(chromium.executablePath()) ? {} : {
    channel: 'chrome'
  };
  return chromium.launch({
    ...options,
    headless: true
  });
}
export function collect(page) {
  const log = [];
  page.on('response', r => {
    const u = new URL(r.url());
    if (u.pathname.startsWith('/api/v1/')) log.push({
      path: u.pathname.slice(7),
      method: r.request().method(),
      status: r.status(),
      query: u.search,
      body: r.request().postDataJSON()
    });
  });
  return log;
}
