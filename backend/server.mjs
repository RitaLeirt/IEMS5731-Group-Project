import { createServer } from 'node:http';
import { statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { exchangeRates } from '../shared/money.mjs';
import { defaultDatabase, openSource } from './source.mjs';
import { FlightSearchError, getFlightOffer, searchFlights } from './flight-search.mjs';
import { catalogRequest } from './travel-api.mjs';
function searchPlaces(query, places) {
  const term = query.trim().toLowerCase();
  if (!term) return places.slice(0, 6);
  return places.filter(p => p.name.toLowerCase().includes(term) || p.airportCode?.toLowerCase().includes(term) || p.id.toLowerCase() === term).sort((a, b) => Number(b.airportCode?.toLowerCase() === term) - Number(a.airportCode?.toLowerCase() === term) || a.id.localeCompare(b.id)).slice(0, 8);
}
async function readBody(req) {
  let text = '';
  req.setEncoding('utf8');
  for await (const chunk of req) text += chunk;
  try {
    return JSON.parse(text);
  } catch {
    throw new FlightSearchError(null, 'Search body is not valid JSON.');
  }
}
export function createApi(options) {
  const exploreCache = new Map();
  let databaseVersion;
  const cacheVersion = () => {
    const path = options.dbPath ?? defaultDatabase;
    return [path,path+'-wal'].map(file=>{
      const stat=statSync(file,{bigint:true,throwIfNoEntry:false});
      return stat ? `${stat.ino}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}` : '';
    }).join('|');
  };
  return async (req, res) => {
    let store;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const url = new URL(req.url, 'http://localhost'),
        path = decodeURIComponent(url.pathname).slice('/api/v1'.length);
      if (!url.pathname.startsWith('/api/v1/')) throw new FlightSearchError(null, 'Endpoint not found.', 404);
      const body = req.method === 'POST' ? await readBody(req) : undefined;
      const exploreKey = options.source==='sqlite' && options.profile==='demo' &&
        req.method==='POST' && (path==='/explore/search' || /^\/explore\/destinations\/[^/]+\/detail$/.test(path))
        ? JSON.stringify([path,body]) : null;
      if (exploreKey!==null) {
        const version=cacheVersion();
        if (version!==databaseVersion) {
          exploreCache.clear();
          databaseVersion=version;
        }
        const cached=exploreCache.get(exploreKey);
        if (cached && cached.expires>Date.now()) {
          res.end(cached.json);
          return;
        }
      }
      store = openSource(options);
      let result;
      if (req.method === 'GET' && path === '/exchange-rates') {
        const rates = store.exchangeRates ?? exchangeRates;
        result = { rates: Object.fromEntries(Object.entries(rates).map(([code, value]) => [code, String(value)])) };
      } else if (req.method === 'GET' && path === '/places') result = {
        items: searchPlaces(url.searchParams.get('q') ?? '', store.places)
      };else if (req.method === 'POST' && path === '/flights/search') result = searchFlights(body, store, undefined, {includeFacets:body?.includeFacets===true});else if (req.method === 'GET' && /^\/flights\/offers\/[^/]+$/.test(path)) result = getFlightOffer(path.split('/').at(-1), url.searchParams.get('currency') ?? 'USD', store);else if (req.method === 'POST' && /^\/flights\/offers\/[^/]+\/validate$/.test(path)) result = searchFlights(body, store, path.split('/')[3]);else result = catalogRequest(req.method, path, body, url.searchParams, store);
      const json=JSON.stringify(result);
      if (exploreKey!==null && json.length<=256000) {
        exploreCache.delete(exploreKey);
        if (exploreCache.size>=24) exploreCache.delete(exploreCache.keys().next().value);
        exploreCache.set(exploreKey,{json,expires:Date.now()+30000});
      }
      res.end(json);
    } catch (e) {
      const known = e instanceof FlightSearchError;
      res.statusCode = known ? e.status : 500;
      if (!known) console.error('Travel API:', e.message);
      res.end(JSON.stringify({
        error: {
          code: known ? e.code : 'INTERNAL_ERROR',
          field: known ? e.field : null,
          message: known ? e.message : 'Travel data could not be read. Check the configured data source and retry.'
        }
      }));
    } finally {
      store?.close();
    }
  };
}
export const configuredSource = () => ({
  source: process.env.TRAVEL_SOURCE ?? 'sqlite',
  profile: process.env.TRAVEL_PROFILE ?? 'demo',
  dbPath: process.env.TRAVEL_DB
});
export const server = createServer(createApi(configuredSource()));
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  server.listen(Number(process.env.PORT ?? 8080), '127.0.0.1', () => console.log('Travel API listening on ' + server.address().port));
}
