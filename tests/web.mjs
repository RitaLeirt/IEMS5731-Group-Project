import { Agent, createServer, request } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { join, extname, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { readFile } from 'node:fs/promises';
import { start as startTcp } from '../scripts/start.mjs';
import { createApi } from '../backend/server.mjs';
import { launchBrowser } from './browser-support.mjs';

const pipes = new Map();
export async function start(options) {
  if (process.env.TRAVEL_BROWSER_TRANSPORT !== 'pipe') return startTcp(options);
  const id = randomUUID();
  const socketPath = process.platform === 'win32' ? '\\\\.\\pipe\\travel-' + id : join(tmpdir(), id + '.sock');
  const server = createServer(createApi(options));
  server.listen(socketPath);
  await once(server, 'listening');
  const url = 'http://' + id + '.test';
  // Reuse the live pipe while Chrome issues concurrent resource and API requests.
  const agent = new Agent({keepAlive:true,maxSockets:1});
  const pending=new Set();
  pipes.set(url,{socketPath,agent,pending});
  return { url, async close() {
    pipes.delete(url);
    await Promise.allSettled([...pending]);
    agent.destroy();
    await new Promise(resolve => server.close(resolve));
  }};
}
// Node runs after hooks in registration order. Keep Chrome and its listener under one owner.
export async function startBrowser(t,options) {
  const web=await start(options);
  let browser;
  t.after(async()=>{
    try {
      if (browser) await Promise.all(browser.contexts().map(context=>context.close()));
    } finally {
      try { await browser?.close(); } finally { await web.close(); }
    }
  });
  browser=await launchBrowser();
  return {web,browser};
}
export async function upstream(route) {
  const req = route.request(), url = new URL(req.url());
  const pipe = pipes.get(url.origin);
  if (!pipe) {
    const response = await route.fetch();
    return { status:response.status(), contentType:'application/json', body:await response.body() };
  }
  const response = sendPipeRequest(pipe,req,url);
  pipe.pending.add(response);
  try { return await response; } finally { pipe.pending.delete(response); }
}
async function sendPipeRequest(pipe,req,url) {
  const transaction = request({ socketPath:pipe.socketPath, path:url.pathname + url.search, method:req.method(),
    headers:{'Content-Type':'application/json'}, agent:pipe.agent });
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
    let body;
    try { body=await readFile(path); }
    catch(err) { if(err.code==='ENOENT') return route.fulfill({status:404,body:''}); throw err; }
    return route.fulfill({body,contentType:mime[ext] ?? 'text/html'});
  });
  return context;
}
export async function newPage(browser) {
  return (await newContext(browser)).newPage();
}
