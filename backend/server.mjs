import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { openSource } from './source.mjs';
import { FlightSearchError, getFlightOffer, searchFlights } from './flight-search.mjs';
import { catalogRequest } from './travel-api.mjs';
import { matchesState, prdReads, stateRequest } from './prd-data.mjs';
const prdReadPaths=new Set(['/flights/search','/flights/price-calendar','/calendar/prices','/flights/date-grid','/flights/price-graph','/price-history']);
function searchPlaces(query, places) {
  const term = query.trim().toLowerCase();
  if (!term) return places.slice(0, 6);
  return places.filter(p => p.name.toLowerCase().includes(term) || p.airportCode?.toLowerCase().includes(term) || p.id.toLowerCase() === term).sort((a, b) => Number(b.airportCode?.toLowerCase() === term) - Number(a.airportCode?.toLowerCase() === term) || a.id.localeCompare(b.id)).slice(0, 8);
}
async function readBody(req) {
  let text = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    text += chunk;
    if (text.length>65536) throw new FlightSearchError(null,'Request body is too large.');
  }
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new FlightSearchError(null, 'Search body is not valid JSON.');
  }
}
export function createApi(options) {
  return async (req, res) => {
    let store;
    let prd = false;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const url = new URL(req.url, 'http://localhost'),
        path = decodeURIComponent(url.pathname).slice('/api/v1'.length);
      if (!url.pathname.startsWith('/api/v1/')) throw new FlightSearchError(null, 'Endpoint not found.', 404);
      prd=matchesState(path) || req.method==='GET' && prdReadPaths.has(path) || path==='/filter-options';
      const body = ['POST','PATCH'].includes(req.method) ? await readBody(req) : undefined;
      store = openSource(options);
      let result;
      if (matchesState(path)) result=stateRequest(options,req,path,body,store.places);
      else if (req.method==='GET' && prdReadPaths.has(path)) result=prdReads(path,url.searchParams,store);
      else if (req.method === 'GET' && path === '/places') result = {
        items: searchPlaces(url.searchParams.get('q') ?? '', store.places)
      };else if (req.method === 'POST' && path === '/flights/search') result = searchFlights(body, store);else if (req.method === 'GET' && /^\/flights\/offers\/[^/]+$/.test(path)) result = getFlightOffer(path.split('/').at(-1), url.searchParams.get('currency') ?? 'USD', store);else if (req.method === 'POST' && /^\/flights\/offers\/[^/]+\/validate$/.test(path)) result = searchFlights(body, store, path.split('/')[3]);else result = catalogRequest(req.method, path, body, url.searchParams, store);
      res.end(JSON.stringify(result));
    } catch (e) {
      const known = e instanceof FlightSearchError;
      res.statusCode = known ? e.status : 500;
      if (!known) console.error('Travel API:', e.message);
      if(prd){
        const status=res.statusCode;
        const field=known?e.field:null;
        const code={400:'VALIDATION_ERROR',403:'UNAUTHORIZED_DEMO_ACTION',404:'NOT_FOUND',409:'VALIDATION_ERROR'}[status]??'INTERNAL_ERROR';
        res.end(JSON.stringify({success:false,error:{code,message:known?e.message:'Local travel data is unavailable.',
          fields:field?[{field,issue:code}]:[]},meta:{traceId:crypto.randomUUID()}}));
      }else res.end(JSON.stringify({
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
  dbPath: process.env.TRAVEL_DB,
  statePath: process.env.TRAVEL_STATE_DB
});
export const server = createServer(createApi(configuredSource()));
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  server.listen(Number(process.env.PORT ?? 8080), '127.0.0.1', () => console.log('Travel API listening on ' + server.address().port));
}
