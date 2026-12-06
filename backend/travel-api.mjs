import { bookingOptions } from './booking-options.mjs';
import { FlightSearchError, localDateTime, validateQuery, validateCurrency, validateTravellers, validateFilters, requireQuery, isLocalDate, searchFlights, offerInCurrency, matchesFilters, compareCheapest, minimumFaresByDate } from './flight-search.mjs';
import { paginate, boundsCheck, stayReviews, staySearch } from './stays.mjs';
import { destinationFaqs, readPriceHistory } from './explore-detail-data.mjs';
const one = {
  adults: 1,
  children: 0,
  infantsInSeat: 0,
  infantsOnLap: 0
};
const day = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const mapHubs = new Set([
  'beijing','shanghai','guangzhou','shenzhen','chengdu','hong-kong','macau','taipei',
  'tokyo','osaka','seoul','busan','bangkok','singapore','kuala-lumpur','hanoi',
  'ho-chi-minh-city','manila','jakarta','new-delhi','kathmandu','colombo','doha','dubai'
]);
function dateRange(start, end, field) {
  requireQuery(isLocalDate(start) && isLocalDate(end) && end >= start && (Date.parse(end) - Date.parse(start)) / 86400000 < 31, field, 'Invalid date range (maximum 31 days).');
  const result = [];
  for (let d = start; d <= end; d = day(d, 1)) result.push(d);
  return result;
}
function datePrices(q, store) {
  const s = q.search;
  const query = validateQuery(s, store.places);
  requireQuery(['one_way', 'round_trip'].includes(s.tripType) && (s.stage ?? 'outbound') === 'outbound', 'search.stage', 'Comparison requires an outbound search.');
  const round = s.tripType === 'round_trip',
    departures = dateRange(q.departFrom, q.departTo, 'departFrom');
  requireQuery(round || q.returnFrom === undefined && q.returnTo === undefined, 'returnFrom', 'One-way comparison has no return range.');
  const returns = round ? dateRange(q.returnFrom, q.returnTo, 'returnFrom') : [null];
  if (q.durationNights !== undefined) {
    const difference = (a,b) => (Date.parse(a) - Date.parse(b)) / 86400000;
    requireQuery(round && Number.isSafeInteger(q.durationNights) && q.durationNights >= 0 &&
      difference(q.returnFrom,q.departFrom) === q.durationNights && difference(q.returnTo,q.departTo) === q.durationNights,
      'durationNights','Return range must match the selected trip length.');
  }
  const returnForDeparture = q.durationNights===undefined ? undefined : departDate=>day(departDate,q.durationNights);
  const minima = minimumFaresByDate(query,store,departures,returns,returnForDeparture);
  const points = [];
  for (const departDate of departures) for (const returnDate of returns) {
    if (returnDate && (returnDate < departDate || q.durationNights !== undefined && returnDate !== day(departDate,q.durationNights))) continue;
    points.push({
      departDate,
      returnDate,
      minPrice:minima.get(departDate + '/' + (returnDate ?? '')) ?? null
    });
  }
  return {
    points
  };
}
function explore(q, store, selected) {
  const {
    origin,
    destination,
    travellers,
    cabin,
    currency = 'USD',
    filters = {},
    dates
  } = q;
  const placeRef = (ref, field) => requireQuery(ref && ['city', 'airport'].includes(ref.kind) && typeof ref.id === 'string' && ref.id.length, field, 'Invalid place.');
  placeRef(origin, 'origin');
  if (destination) placeRef(destination, 'destination');
  validateTravellers(travellers);
  validateCurrency(currency);
  validateFilters(filters, currency, 2);
  requireQuery(['economy', 'business', 'premium_economy', 'first'].includes(cabin), 'cabin', 'Invalid cabin.');
  requireQuery(dates && ['fixed', 'flexible'].includes(dates.mode), 'dates.mode', 'Invalid date mode.');
  const fixed = dates.mode === 'fixed',
    start = fixed ? dates.departDate : dates.startDate ?? '2026-12-05';
  requireQuery(isLocalDate(start), 'dates', 'Invalid departure date.');
  const end = fixed ? dates.returnDate : dates.endDate ?? day(start, 180),
    nights = dates.durationNights ?? 7;
  requireQuery(isLocalDate(end) && end >= start, 'dates', 'Invalid end date.');
  requireQuery(fixed || Number.isInteger(nights) && nights >= 1 && nights <= (Date.parse(end) - Date.parse(start)) / 86400000, 'dates.durationNights', 'Invalid flexible duration.');
  const within = boundsCheck(q.bounds),
    places = new Map(store.places.map(p => [p.id, p]));
  if (selected && !places.has(selected)) throw new FlightSearchError(null, 'Destination not found.', 404);
  const originAirports = origin.kind === 'airport' ? [origin.id] : store.places.filter(p=>p.kind==='airport' && p.cityId===origin.id).map(p=>p.id);
  const destinationAirports = selected ? store.places.filter(p=>p.kind==='airport' && p.cityId===selected).map(p=>p.id) : undefined;
  const candidates = store.availableFrom
    ? store.availableFrom(originAirports,'round_trip',cabin,travellers,start,fixed ? start : end,end,destinationAirports)
    : store.available ? store.available('round_trip',cabin,travellers,start,fixed ? start : end,end)
    : Object.keys(one).every(k => travellers[k] === store.availability.travellers[k]) && cabin === store.availability.cabin ? store.flightOffers : [];
  const groups = new Map();
  const matches = (ref, airport) => ref.kind === 'airport' ? ref.id === airport?.id : ref.id === airport?.cityId;
  for (const raw of candidates) {
    const [out, back] = raw.legs;
    const first = out.segments[0],
      last = out.segments.at(-1),
      from = places.get(first.origin.id),
      to = places.get(last.destination.id),
      city = places.get(to?.cityId);
    if (!city || !matches(origin, from) || destination && !matches(destination, to) || !within(city.location) || selected && city.id !== selected) continue;
    const departDate = localDateTime(first.departAt, from.timezone).date;
    const backFirst = back.segments[0];
    const returnDate = localDateTime(backFirst.departAt, places.get(backFirst.origin.id).timezone).date;
    if (fixed ? departDate !== start || returnDate !== end : departDate < start || returnDate > end || returnDate !== day(departDate, nights)) continue;
    if (Date.parse(last.arriveAt) >= Date.parse(back.segments[0].departAt)) continue;
    const offer = offerInCurrency(raw, currency, store.exchangeRates);
    if (!matchesFilters(offer, filters, places, store.airlines)) continue;
    if (!groups.has(city.id)) groups.set(city.id, []);
    groups.get(city.id).push({
      city,
      offer,
      departDate,
      returnDate
    });
  }
  const cards = [...groups.values()].map(group => {
    group.sort((a, b) => compareCheapest(a.offer, b.offer));
    const {
      city,
      offer,
      departDate,
      returnDate
    } = group[0];
    return {
      destinationId: city.id,
      place: city,
      bestOfferId: offer.id,
      minPrice: offer.totalPrice,
      departDate,
      returnDate,
      durationMinutes: offer.legs[0].durationMinutes,
      stops: offer.legs[0].stops
    };
  }).sort((a, b) => a.minPrice.amountMinor - b.minPrice.amountMinor || a.destinationId.localeCompare(b.destinationId));
  const imageQuery = store.profile === 'demo' ? store.db.prepare(`SELECT media_url FROM destination_images
    WHERE destination_id=? AND coalesce(creator,'') NOT IN ('Course demo','IEMS5731 original demo art')`) : null;
  const withImage = card=>({...card,imageUrl:imageQuery?.get(card.destinationId)?.media_url ?? null});
  if (!selected) {
    const page = paginate(cards,q);
    const result = {...page,items:page.items.map(withImage)};
    if (q.includeMap === true) {
      const priority = card => mapHubs.has(card.destinationId) ? 1 : 0;
      result.mapItems = cards.slice().sort((a,b)=>priority(b)-priority(a)).slice(0,120)
        .map(({destinationId,place,minPrice})=>({destinationId,place,minPrice,priority:priority({destinationId})}));
    }
    return result;
  }
  if (!cards.length) throw new FlightSearchError('destination', 'No compatible destination offer. Refresh the search.', 409);
  const item = withImage(cards[0]);
  const flightOffers = groups.get(selected).filter(r => r.departDate === item.departDate && r.returnDate === item.returnDate).map(r => r.offer).slice(0, 12);
  const previewCarrierCodes = new Set(flightOffers.map(offer => offer.legs[0].segments[0].marketingAirlineCode));
  const carriers = store.airlines.filter(airline => previewCarrierCodes.has(airline.code))
    .map(({code, name, logoUrl}) => ({code, name, logoUrl: logoUrl ?? null}));
  const stayKinds = ['hotel', 'rental'];
  const stayPages = stayKinds.map(kind => item.returnDate > item.departDate ? staySearch({
    kind,
    cityId: selected,
    checkIn: item.departDate,
    checkOut: item.returnDate,
    adults: travellers.adults,
    children: travellers.children + travellers.infantsInSeat + travellers.infantsOnLap,
    currency,
    pageSize: 3
  }, store) : {items: [], total: 0});
  const stayTotals = Object.fromEntries(stayKinds.map((kind, index) => [kind, stayPages[index].total]));
  const photoByStay = store.profile === 'demo' && store.db.prepare(
    "SELECT 1 FROM pragma_table_info('explore_stay_photos') WHERE name='url'"
  ).get() ? store.db.prepare(`SELECT url, source_url AS sourceUrl, author, license_url AS licenseUrl, license_name AS licenseName
    FROM explore_stay_photos WHERE stay_id=?`) : null;
  const stays = stayPages.flatMap(page => page.items.map(stay => ({
    ...stay, previewPhoto: stay.previewPhoto ?? photoByStay?.get(stay.id) ?? null
  })));
  const months = store.profile === 'demo' ? store.db.prepare('SELECT month,avg_low_c AS lowC,avg_high_c AS highC,popularity FROM destination_months WHERE destination_id=? ORDER BY month').all(selected) : [];
  return {
    item,
    flightOffers,
    carriers,
    stays,
    stayTotals,
    faqs: destinationFaqs(store.profile === 'demo' ? store.db : null, selected),
    visitMonths: months.map(m => ({
      ...m,
      popularity: {
        low: 1,
        moderate: 3,
        high: 5
      }[m.popularity] ?? null
    }))
  };
}
function filterOptions(scope, store, search) {
  const group = (key, label, pairs) => ({
    key,
    label,
    options: pairs.map(([code, label, logoUrl]) => ({
      code,
      label,
      ...(logoUrl && {logoUrl})
    }))
  });
  if (['flights', 'explore'].includes(scope)) {
    let airlines = store.profile === 'fixture' ? [['AB', 'AB']] : store.airlines.map(a => [a.code, a.name, a.logoUrl]);
    if (scope === 'flights' && search !== null) {
      let query;
      try {
        query = JSON.parse(search);
      } catch {
        throw new FlightSearchError('search', 'Invalid flight query.');
      }
      validateQuery(query, store.places);
      airlines = airlines.filter(([code]) => {
        try {
          return searchFlights({
            ...query,
            page: 1,
            pageSize: 1,
            filters: {
              ...query.filters,
              airlineCodes: [code]
            }
          }, store).results.total > 0;
        } catch (error) {
          if (error instanceof FlightSearchError && error.status === 409) return false;
          throw error;
        }
      });
    }
    const codes = store.profile === 'fixture' ? [] : [...new Set(store.airlines.flatMap(a => a.allianceCodes))];
    return {
      groups: [group('airlineCodes', 'Airlines', airlines), group('allianceCodes', 'Alliances', codes.map(c => [c, {
        oneworld: 'Oneworld',
        skyteam: 'SkyTeam',
        'star-alliance': 'Star Alliance'
      }[c] ?? c])), group('maxStops', 'Stops', [['0', 'Nonstop'], ['1', 'One stop or fewer'], ['2', 'Two stops or fewer']])]
    };
  }
  if (['hotels', 'rentals'].includes(scope)) {
    const hotel = scope === 'hotels';
    const db = store.profile === 'demo' ? store.db : null;
    const type = hotel ? 'hotel' : 'vacation_rental';
    const amenities = db?.prepare('SELECT DISTINCT a.code FROM stay_amenities a JOIN stays s USING(stay_id) WHERE s.stay_type=? ORDER BY a.code').all(type) ?? [];
    const labels = {wifi:'Wi-Fi',air_conditioning:'Air conditioning'};
    const label = code => labels[code] ?? (code[0].toUpperCase()+code.slice(1)).replaceAll('_',' ');
    const values = hotel
      ? db?.prepare('SELECT DISTINCT hotel_class AS value FROM stay_profiles JOIN stays USING(stay_id) WHERE stay_type=? AND hotel_class IS NOT NULL ORDER BY value').all(type)
      : db?.prepare('SELECT DISTINCT property_type AS value FROM stay_profiles JOIN stays USING(stay_id) WHERE stay_type=? AND property_type IS NOT NULL ORDER BY value').all(type);
    return {groups:[group('amenityCodes','Amenities',amenities.map(a=>[a.code,label(a.code)])),
      group(hotel?'hotelClasses':'propertyTypes',hotel?'Hotel class':'Property type',(values ?? []).map(({value})=>[String(value),hotel?value+' stars':label(value)]))]};
  }
  throw new FlightSearchError(null, 'Unknown filter scope.', 404);
}
export function catalogRequest(method, path, q, params, store) {
  if (method === 'POST') requireQuery(q && typeof q === 'object' && !Array.isArray(q), null, 'Expected a query object.');
  const booking = /^\/flights\/offers\/([^/]+)\/booking-options$/.exec(path);
  if (method === 'GET' && booking) return bookingOptions(decodeURIComponent(booking[1]), params.get('currency') ?? 'USD', store);
  if (method === 'POST' && path === '/flights/date-prices') return datePrices(q, store);
  if (method === 'POST' && path === '/flights/price-history') return readPriceHistory(q, store);
  if (method === 'POST' && path === '/explore/search') return explore(q, store);
  const detail = /^\/explore\/destinations\/([^/]+)\/detail$/.exec(path);
  if (method === 'POST' && detail) return explore(q, store, detail[1]);
  if (method === 'GET' && path === '/flight-recommendations') {
    const origin = store.places.find(p => p.id === (params.get('originId') ?? 'PVG'));
    requireQuery(origin, 'originId', 'Unknown origin.');
    const ref = {
      kind: origin.kind,
      id: origin.id
    };
    function option(key, defaultValue) {
      if (!params.has(key)) return defaultValue;
      try {
        return JSON.parse(params.get(key));
      } catch {
        throw new FlightSearchError(key, 'Invalid recommendation criteria.');
      }
    }
    const rows = explore({
      origin: ref,
      travellers: option('travellers', one),
      filters: option('filters', {}),
      cabin: params.get('cabin') ?? 'economy',
      currency: params.get('currency') ?? 'USD',
      dates: {
        mode: 'flexible'
      },
      pageSize: 6
    }, store).items;
    return {
      items: rows.map(r => ({
        id: 'rec:' + origin.id + ':' + r.destinationId,
        origin: ref,
        destination: {
          kind: 'city',
          id: r.destinationId
        },
        departDate: r.departDate,
        returnDate: r.returnDate,
        minPrice: r.minPrice
      }))
    };
  }
  if (method === 'POST' && path === '/stays/search') return staySearch(q, store);
  const stay = /^\/stays\/([^/]+)\/(detail|reviews)$/.exec(path);
  if (stay && method === 'POST' && stay[2] === 'detail') return staySearch(q, store, stay[1]);
  if (stay && method === 'GET' && stay[2] === 'reviews') {
    if (store.profile !== 'demo' || !store.db?.prepare('SELECT 1 FROM stays WHERE stay_id=?').get(stay[1])) throw new FlightSearchError(null, 'Property not found.', 404);
    return stayReviews(store.db,stay[1], {
      page: Number(params.get('page') ?? 1),
      pageSize: Number(params.get('pageSize') ?? 5)
    }, params.get('topicCode') ?? '');
  }
  if (method === 'GET' && path.startsWith('/filters/')) return filterOptions(path.slice(9), store, params.get('search'));
  throw new FlightSearchError(null, 'Endpoint not found.', 404);
}
