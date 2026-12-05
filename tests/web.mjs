import { createServer, request } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { join, extname, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { readFile } from 'node:fs/promises';
import { start as startTcp } from '../scripts/start.mjs';
import { createApi } from '../backend/server.mjs';

const pipes = new Map();
export async function start(options) {
  if (process.env.TRAVEL_BROWSER_TRANSPORT !== 'pipe') return startTcp(options);
  const id = randomUUID();
  const socketPath = process.platform === 'win32' ? '\\\\.\\pipe\\travel-' + id : join(tmpdir(), id + '.sock');
  const server = createServer(createApi(options));
  server.listen(socketPath);
  await once(server, 'listening');
  const url = 'http://' + id + '.test';
  pipes.set(url, socketPath);
  return { url, async close() {
    pipes.delete(url);
    await new Promise(resolve => server.close(resolve));
  }};
}
export async function upstream(route) {
  const req = route.request(), url = new URL(req.url());
  const socketPath = pipes.get(url.origin);
  if (!socketPath) {
    const response = await route.fetch();
    return { status:response.status(), contentType:'application/json', body:await response.body() };
  }
  const transaction = request({ socketPath, path:url.pathname + url.search, method:req.method(),
    headers:{'Content-Type':'application/json'}, agent:false });
  const received = once(transaction,'response');
  transaction.end(req.postDataBuffer());
  const [res] = await received;
  const chunks = [];
  for await (const chunk of res) chunks.push(chunk);
  return {status:res.statusCode,contentType:'application/json',body:Buffer.concat(chunks)};
}
export async function newContext(browser, options) {
  const context = await browser.newContext(options);
  if (!pipes.size) return context;
  await context.route('**/*', async route => {
    const u = new URL(route.request().url());
    if (!pipes.has(u.origin)) return route.abort();
    if (u.pathname.startsWith('/api/')) return route.fulfill(await upstream(route));
    const root = resolve(process.env.TRAVEL_TEST_SITE || 'dist'), ext = extname(u.pathname);
    const path = ext ? resolve(root, '.' + decodeURIComponent(u.pathname)) : join(root,'index.html');
    if (!path.startsWith(root+sep)) return route.abort();
    const mime = {'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.jpg':'image/jpeg'};
    try {return await route.fulfill({body:await readFile(path),contentType:mime[ext] ?? 'text/html'});}
    catch {return route.fulfill({status:404,body:''});}
  });
  return context;
}
export async function newPage(browser) {
  return (await newContext(browser)).newPage();
}
