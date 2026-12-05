import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { flightFixture } from './flight-fixture.mjs';
import { FlightSearchError, getFlightOffer, searchFlights } from './flight-search.mjs';

const { seed } = flightFixture;
const { places } = seed;

function searchPlaces(query) {
  const term = query.trim().toLowerCase();
  if (!term) {
    return places.slice(0, 6);
  }

  const matches = places.filter(({ name, airportCode }) =>
    name.toLowerCase().includes(term) || airportCode?.toLowerCase().includes(term)
  );
  const isExactAirportCode = ({ airportCode }) => airportCode?.toLowerCase() === term;

  matches.sort((left, right) => {
    const leftIsExact = isExactAirportCode(left);
    const rightIsExact = isExactAirportCode(right);
    if (leftIsExact !== rightIsExact) {
      return leftIsExact ? -1 : 1;
    }
    if (left.id === right.id) {
      return 0;
    }
    return left.id < right.id ? -1 : 1;
  });
  return matches.slice(0, 8);
}

async function readSearchBody(request) {
  let body = '';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    body += chunk;
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new FlightSearchError(null, 'Search body is not valid JSON.');
  }
}

function decodeOfferId(pathSegment) {
  try {
    return decodeURIComponent(pathSegment);
  } catch {
    return null;
  }
}

export const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (request.method === 'GET' && url.pathname === '/api/v1/places') {
    const items = searchPlaces(url.searchParams.get('q') ?? '');
    response.end(JSON.stringify({ items }));
    return;
  }

  const isSearch = request.method === 'POST' && url.pathname === '/api/v1/flights/search';
  const offerPath = request.method === 'GET' && /^\/api\/v1\/flights\/offers\/([^/]+)$/.exec(url.pathname);
  if (isSearch || offerPath) {
    try {
      const data = isSearch
        ? searchFlights(await readSearchBody(request), seed)
        : getFlightOffer(decodeOfferId(offerPath[1]), url.searchParams.get('currency') ?? 'USD', seed);
      response.end(JSON.stringify(data));
    } catch (error) {
      const failure = error instanceof FlightSearchError
        ? error
        : { status: 500, code: 'INTERNAL_ERROR', message: 'Flight request failed.', field: null };
      response.statusCode = failure.status;
      response.end(JSON.stringify({ error: { code: failure.code, message: failure.message, field: failure.field } }));
    }
    return;
  }

  response.statusCode = 404;
  response.end(JSON.stringify({
    error: { code: 'NOT_FOUND', message: 'Endpoint not found.', field: null },
  }));
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = '127.0.0.1';
  const port = Number(process.env.PORT ?? '8080');
  server.listen(port, host, () => {
    console.log(`IEMS5731 API listening on http://${host}:${server.address().port}/api/v1`);
  });
}
