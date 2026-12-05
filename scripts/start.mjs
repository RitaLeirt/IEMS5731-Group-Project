import http from 'node:http';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer as createViteServer, loadEnv } from 'vite';
import { createApi, configuredSource } from '../backend/server.mjs';
export async function start({
  port = 5173,
  ...options
} = {}) {
  const handler = createApi({
    ...configuredSource(),
    ...options
  });
  const web = http.createServer((req, res) => {
    if (req.url.split('?')[0].startsWith('/api/')) {
      handler(req, res);
    } else {
      vite.middlewares(req, res);
    }
  });
  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: { server: web }
    },
    appType: 'spa'
  });
  try {
    await new Promise((resolve, reject) => web.once('error', reject).listen(port, '127.0.0.1', resolve));
  } catch (err) {
    await vite.close();
    throw err;
  }
  const url = 'http://127.0.0.1:' + web.address().port;
  return {
    url,
    async close() {
      await vite.close();
      web.closeAllConnections();
      await new Promise(resolve => web.close(resolve));
    }
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = name => process.argv.find(v => v.startsWith('--' + name + '='))?.split('=').slice(1).join('=');
  const config = configuredSource();
  config.source = arg('source') ?? config.source;
  config.profile = arg('profile') ?? (config.source === 'json' ? 'fixture' : config.profile);
  const restoredV6 = fileURLToPath(new URL('../data/integration/v6/travel-demo-v6.sqlite', import.meta.url));
  const service = await start({
    ...config,
    dbPath: config.dbPath ?? loadEnv('development',process.cwd(),'TRAVEL_').TRAVEL_DB ??
      (config.profile === 'demo' && existsSync(restoredV6) ? restoredV6 : undefined),
    port: Number(arg('port') ?? process.env.PORT ?? 5173)
  });
  console.log('Data source: ' + config.source + ' / ' + config.profile);
  console.log('Travel demo: ' + service.url);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
    await service.close();
    process.exit(0);
  });
}
