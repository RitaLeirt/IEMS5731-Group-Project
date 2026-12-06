import { compareEmissions, legEmissions } from '../shared/flight-emissions.mjs';
const TRAVELLER_FIELDS = ['adults', 'children', 'infantsInSeat', 'infantsOnLap'];
const CABINS = ['economy', 'premium_economy', 'business', 'first'];
const LEG_COUNTS = { one_way: [1, 1], round_trip: [2, 2], multi_city: [2, 5] };
import {convertMoney,exchangeRates} from '../shared/money.mjs';
const localFormatters = new Map();

export class FlightSearchError extends Error {
  constructor(field, message, status = 400) {
    super(message);
    this.field = field;
    this.status = status;
    this.code = { 404: 'NOT_FOUND', 409: 'SELECTION_STALE' }[status] ?? 'INVALID_QUERY';
  }
}

function requireQuery(condition, field, message) {
  if (!condition) {
    throw new FlightSearchError(field, message);
  }
}

function validateCurrency(currency) {
  requireQuery(typeof currency === 'string' && Object.hasOwn(exchangeRates, currency), 'currency', 'Unsupported currency.');
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isId(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isIntegerInRange(value, min, max = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

function isLocalDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function validateTravellers(travellers) {
  requireQuery(isObject(travellers), 'travellers', 'Traveller counts are required.');
  for (const field of TRAVELLER_FIELDS) {
    requireQuery(isIntegerInRange(travellers[field], 0), 'travellers.' + field, 'Traveller count must be a non-negative integer.');
  }
  requireQuery(travellers.adults >= 1, 'travellers.adults', 'At least one adult is required.');
  requireQuery(travellers.infantsOnLap <= travellers.adults, 'travellers.infantsOnLap', 'Each lap infant needs an adult.');
  const total = TRAVELLER_FIELDS.reduce((sum, field) => sum + travellers[field], 0);
  requireQuery(total <= 9, 'travellers', 'A maximum of nine travellers is allowed.');
}

function validateFilters(filters, currency, legCount) {
  requireQuery(isObject(filters), 'filters', 'Filters must be an object.');
  if (Object.hasOwn(filters, 'lowerEmissionsOnly')) requireQuery(typeof filters.lowerEmissionsOnly === 'boolean', 'filters.lowerEmissionsOnly', 'Expected a boolean.');
  for (const [field, min, max] of [['maxStops', 0, 2], ['maxDurationMinutes', 1], ['minCarryOn', 0], ['minCheckedBags', 0], ['minLayoverMinutes', 0], ['maxLayoverMinutes', 0]]) {
    if (Object.hasOwn(filters, field)) {
      requireQuery(isIntegerInRange(filters[field], min, max), 'filters.' + field, 'Filter must be an integer within its allowed range.');
    }
  }
  if (filters.minLayoverMinutes !== undefined && filters.maxLayoverMinutes !== undefined) {
    requireQuery(filters.minLayoverMinutes <= filters.maxLayoverMinutes, 'filters.minLayoverMinutes', 'Minimum layover cannot exceed maximum layover.');
  }
  for (const field of ['airlineCodes', 'allianceCodes', 'connectingAirportIds']) {
    if (Object.hasOwn(filters, field)) {
      const values = filters[field];
      requireQuery(Array.isArray(values) && values.every(isId), 'filters.' + field, 'Filter must be a list of non-empty IDs.');
    }
  }
  for (const field of ['minPrice', 'maxPrice']) {
    if (Object.hasOwn(filters, field)) {
      const price = filters[field];
      requireQuery(isObject(price) && isIntegerInRange(price.amountMinor, 0) && price.currency === currency,
        'filters.' + field, 'Price must be a non-negative minor-unit amount in the query currency.');
    }
  }
  if (filters.minPrice && filters.maxPrice) {
    requireQuery(filters.minPrice.amountMinor <= filters.maxPrice.amountMinor,
      'filters.minPrice', 'Minimum price cannot exceed maximum price.');
  }
  if (Object.hasOwn(filters, 'timeWindows')) {
    requireQuery(Array.isArray(filters.timeWindows), 'filters.timeWindows', 'Time windows must be a list.');
    const seen = new Set();
    for (const [index, window] of filters.timeWindows.entries()) {
      const field = `filters.timeWindows[${index}]`;
      requireQuery(isObject(window), field, 'Time window must be an object.');
      requireQuery(isIntegerInRange(window.legIndex, 0, legCount - 1), field + '.legIndex', 'Time window leg is outside the trip.');
      requireQuery(['departure', 'arrival'].includes(window.event), field + '.event', 'Unknown time window event.');
      requireQuery(isIntegerInRange(window.startMinute, 0, 1439) && isIntegerInRange(window.endMinute, 1, 1440) &&
        window.startMinute < window.endMinute, field, 'Invalid time window range.');
      const key = window.legIndex + ':' + window.event;
      requireQuery(!seen.has(key), field, 'Duplicate time window for this leg and event.');
      seen.add(key);
    }
  }
}

function resolvePlace(ref, field, places) {
  requireQuery(isObject(ref) && ['airport', 'city'].includes(ref.kind) && isId(ref.id), field, 'A city or airport ID is required.');
  const airports = places.filter(place => place.kind === 'airport' && (ref.kind === 'city' ? place.cityId === ref.id : place.id === ref.id));
  return { airportIds: new Set(airports.map(place => place.id)), ref };
}

function samePlace(left, right) {
  if (left.ref.id === right.ref.id && left.ref.kind === right.ref.kind) {
    return true;
  }
  return left.airportIds.size > 0 && left.airportIds.size === right.airportIds.size &&
    [...left.airportIds].every(id => right.airportIds.has(id));
}

function validateQuery(query, places) {
  requireQuery(isObject(query), null, 'Search body must be a JSON object.');
  requireQuery(query.includeFacets === undefined || typeof query.includeFacets === 'boolean', 'includeFacets', 'Expected a boolean.');
  const {
    tripType, legs, travellers, cabin, selectedOutboundId,
    currency = 'USD', filters = {}, sort = 'best', stage = 'outbound', page = 1, pageSize = 20,
  } = query;
  requireQuery(typeof tripType === 'string' && Object.hasOwn(LEG_COUNTS, tripType), 'tripType', 'Unknown trip type.');
  const [minimumLegs, maximumLegs] = LEG_COUNTS[tripType];
  requireQuery(Array.isArray(legs) && isIntegerInRange(legs.length, minimumLegs, maximumLegs), 'legs', 'Invalid leg count for this trip type.');
  const searchLegs = legs.map((leg, index) => {
    const field = `legs[${index}]`;
    requireQuery(isObject(leg), field, 'Leg must be an object.');
    const origin = resolvePlace(leg.origin, field + '.origin', places);
    const destination = resolvePlace(leg.destination, field + '.destination', places);
    requireQuery(!samePlace(origin, destination), field + '.destination', 'Origin and destination must cover different airports.');
    requireQuery(isLocalDate(leg.departDate), field + '.departDate', 'Expected a valid local date in YYYY-MM-DD format.');
    requireQuery(index === 0 || leg.departDate >= legs[index - 1].departDate,
      field + '.departDate', 'A later leg cannot depart on an earlier date.');
    return { origin, destination, departDate: leg.departDate };
  });
  if (tripType === 'round_trip') {
    requireQuery(samePlace(searchLegs[0].destination, searchLegs[1].origin),
      'legs[1].origin', 'Return origin must match the outbound destination.');
    requireQuery(samePlace(searchLegs[0].origin, searchLegs[1].destination),
      'legs[1].destination', 'Return destination must match the outbound origin.');
  }
  validateTravellers(travellers);
  requireQuery(CABINS.includes(cabin), 'cabin', 'Unknown cabin.');
  validateCurrency(currency);
  requireQuery(['best', 'cheapest', 'departure_time', 'arrival_time', 'duration', 'emissions'].includes(sort), 'sort', 'Unknown sort order.');
  requireQuery(stage === 'outbound' || (stage === 'return' && tripType === 'round_trip'), 'stage', 'Stage is invalid for this trip type.');
  requireQuery(stage === 'return' ? isId(selectedOutboundId) : !Object.hasOwn(query, 'selectedOutboundId'),
    'selectedOutboundId', 'Only the return stage requires a selected outbound ID.');
  requireQuery(isIntegerInRange(page, 1), 'page', 'Page must be a positive integer.');
  requireQuery(isIntegerInRange(pageSize, 1, 50), 'pageSize', 'Page size must be between 1 and 50.');
  validateFilters(filters, currency, legs.length);
  return { tripType, searchLegs, travellers, cabin, currency, filters, sort, stage, selectedOutboundId, page, pageSize };
}

function localDateTime(instant, timezone) {
  let formatter = localFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    localFormatters.set(timezone, formatter);
  }
  const { year, month, day, hour, minute } = Object.fromEntries(
    formatter.formatToParts(new Date(instant)).map(({ type, value }) => [type, value])
  );
  return { date: year + '-' + month + '-' + day, minute: Number(hour) * 60 + Number(minute) };
}



function offerInCurrency(offer, currency, rates) {
  return {
    ...offer,
    totalPrice: convertMoney(offer.totalPrice, currency, rates),
    fareOptions: offer.fareOptions.map(fare => ({
      ...fare,
      totalPrice: convertMoney(fare.totalPrice, currency, rates),
      ...(fare.changeFee ? { changeFee: convertMoney(fare.changeFee, currency, rates) } : {}),
    })),
  };
}

export function getFlightOffer(offerId, currency, seed) {
  validateCurrency(currency);
  const offer = seed.findOffer ? seed.findOffer(offerId) : seed.flightOffers.find(candidate => candidate.id === offerId);
  if (!offer) {
    throw new FlightSearchError(null, 'Flight offer not found.', 404);
  }
  return offerInCurrency(offer, currency, seed.exchangeRates);
}

function matchesLegRoute(leg, searchLeg, cabin) {
  const first = leg.segments[0];
  const last = leg.segments.at(-1);
  return searchLeg.origin.airportIds.has(first.origin.id) && searchLeg.destination.airportIds.has(last.destination.id) &&
    leg.segments.every(segment => segment.cabin === cabin);
}

function departureDate(leg, airports) {
  const first = leg.segments[0];
  return localDateTime(first.departAt, airports.get(first.origin.id).timezone).date;
}

function legsInOrder(legs) {
  return legs.every((leg,i) => i === 0 || Date.parse(legs[i-1].segments.at(-1).arriveAt) < Date.parse(leg.segments[0].departAt));
}

function fixtureOffers({tripType,cabin,travellers}, seed) {
  const available = cabin === seed.availability.cabin && TRAVELLER_FIELDS.every(f => travellers[f] === seed.availability.travellers[f]);
  return available && tripType === 'round_trip' ? seed.flightOffers : [];
}

export function minimumFaresByDate(query, seed, departures, returns, returnForDeparture) {
  const {tripType,searchLegs,travellers,cabin,currency,filters} = query;
  const airports = new Map(seed.places.filter(place => place.kind === 'airport').map(place => [place.id, place]));
  const first = searchLegs[0];
  const end = returns.at(-1) ?? departures.at(-1);
  const offers = seed.availableFrom
    ? seed.availableFrom([...first.origin.airportIds],tripType,cabin,travellers,departures[0],departures.at(-1),end,[...first.destination.airportIds])
    : seed.available
      ? seed.available(tripType,cabin,travellers,departures[0],departures.at(-1),end)
      : fixtureOffers(query,seed);
  const outgoing = new Set(departures), incoming = new Set(returns);
  const minima = new Map();
  for (const offer of offers) {
    const {legs} = offer;
    if (legs.length !== searchLegs.length || !legs.every((leg,i) => matchesLegRoute(leg,searchLegs[i],cabin)) || !legsInOrder(legs)) continue;
    const depart = departureDate(legs[0],airports);
    const back = legs[1] ? departureDate(legs[1],airports) : null;
    if (!outgoing.has(depart) || !incoming.has(back) || (returnForDeparture && returnForDeparture(depart)!==back)) continue;
    const totalPrice = convertMoney(offer.totalPrice,currency,seed.exchangeRates);
    const key = depart + '/' + (back ?? '');
    const previous = minima.get(key);
    if ((!previous || totalPrice.amountMinor < previous.amountMinor) &&
        matchesFilters({...offer,totalPrice},filters,airports,seed.airlines)) minima.set(key,totalPrice);
  }
  return minima;
}

function layovers(legs) {
  return legs.flatMap(leg => leg.segments.slice(1).map((segment, index) =>
    (Date.parse(segment.departAt) - Date.parse(leg.segments[index].arriveAt)) / 60000));
}

function flightFacets(offers, places, airlines, currency, legIndex) {
  const ids = new Set(), carriers = new Set();
  let maxPrice = 0, maxDurationMinutes = 0, maxLayoverMinutes = 0;
  for (const offer of offers) {
    maxPrice = Math.max(maxPrice, offer.totalPrice.amountMinor);
    for (const leg of offer.legs) {
      maxDurationMinutes = Math.max(maxDurationMinutes, leg.durationMinutes);
      for (const segment of leg.segments) carriers.add(segment.marketingAirlineCode);
      for (const segment of leg.segments.slice(0,-1)) ids.add(segment.destination.id);
    }
    for (const minutes of layovers(offer.legs)) {
      if (Number.isFinite(minutes) && minutes >= 0) maxLayoverMinutes = Math.max(maxLayoverMinutes, Math.ceil(minutes));
    }
  }
  return {
    airlines: [...carriers].sort().map(code => {
      const airline = airlines.find(item => item.code === code);
      return {code, label: airline?.name ?? code, ...(airline?.logoUrl && {logoUrl:airline.logoUrl})};
    }),
    connectingAirports: [...ids].sort().map(code => ({code, label: places.get(code)?.name ?? code})),
    maxPrice: offers.length ? {amountMinor:maxPrice,currency} : null,
    maxDurationMinutes,
    maxLayoverMinutes,
    ...(offers.some(offer => offer.legs[legIndex].typicalEmissionsKg > 0 && legEmissions(offer.legs[legIndex]) !== null) && {hasEmissionsComparison:true}),
  };
}

function matchesFilters(offer, filters, airports, airlines, legIndex = 0) {
  const { legs, totalPrice: { amountMinor }, carryOnIncluded, checkedBagsIncluded } = offer;
  const segments = legs.flatMap(leg => leg.segments);
  const selectedAirlines = new Set(segments.map(segment => segment.marketingAirlineCode));
  const estimate = filters.lowerEmissionsOnly ? legEmissions(legs[legIndex]) : null;
  return (!filters.lowerEmissionsOnly || (compareEmissions(estimate, legs[legIndex].typicalEmissionsKg)?.level === 'lower')) &&
    legs.every(leg => leg.stops <= (filters.maxStops ?? Infinity) && leg.durationMinutes <= (filters.maxDurationMinutes ?? Infinity)) &&
    amountMinor >= (filters.minPrice?.amountMinor ?? 0) && amountMinor <= (filters.maxPrice?.amountMinor ?? Infinity) &&
    (!filters.airlineCodes?.length || filters.airlineCodes.some(code => selectedAirlines.has(code))) &&
    (!filters.allianceCodes?.length || airlines.some(airline => selectedAirlines.has(airline.code) &&
      airline.allianceCodes?.some(code => filters.allianceCodes.includes(code)))) &&
    (!filters.minCarryOn || (carryOnIncluded !== null && carryOnIncluded >= filters.minCarryOn)) &&
    (!filters.minCheckedBags || (Number.isInteger(checkedBagsIncluded) && checkedBagsIncluded >= filters.minCheckedBags)) &&
    (filters.minLayoverMinutes === undefined && filters.maxLayoverMinutes === undefined ||
      layovers(legs).every(minutes => Number.isFinite(minutes) && minutes >= (filters.minLayoverMinutes ?? 0) &&
        minutes <= (filters.maxLayoverMinutes ?? Infinity))) &&
    (!filters.connectingAirportIds?.length || legs.some(leg =>
      leg.segments.slice(0, -1).some(segment => filters.connectingAirportIds.includes(segment.destination.id)))) &&
    (filters.timeWindows ?? []).every(window => {
      const leg = legs[window.legIndex];
      const segment = window.event === 'departure' ? leg.segments[0] : leg.segments.at(-1);
      const { minute } = window.event === 'departure'
        ? localDateTime(segment.departAt, airports.get(segment.origin.id).timezone)
        : localDateTime(segment.arriveAt, airports.get(segment.destination.id).timezone);
      return minute >= window.startMinute && minute < window.endMinute;
    });
}

function compareCheapest(left, right) {
  const priceOrder = left.totalPrice.amountMinor - right.totalPrice.amountMinor;
  if (priceOrder || left.id === right.id) {
    return priceOrder;
  }
  return left.id < right.id ? -1 : 1;
}

function cheapestByOutbound(offers) {
  const byOutbound = new Map();
  for (const offer of offers) {
    const key = offer.legs[0].id;
    const current = byOutbound.get(key);
    if (!current || compareCheapest(offer, current) < 0) {
      byOutbound.set(key, offer);
    }
  }
  return [...byOutbound.values()];
}

function sortOffers(offers, sort, stage, airports) {
  const legIndex = stage === 'return' ? 1 : 0;
  const localTimeKey = (segment, event) => {
    const departure = event === 'departure_time';
    const airport = (departure ? segment.origin : segment.destination).id;
    const {date, minute} = localDateTime(departure ? segment.departAt : segment.arriveAt, airports.get(airport).timezone);
    return Date.parse(date) / 60000 + minute;
  };
  const keyFor = offer => {
    const leg = offer.legs[legIndex];
    switch (sort) {
      case 'best': return -offer.bestScore;
      case 'departure_time': return localTimeKey(leg.segments[0], sort);
      case 'arrival_time': return localTimeKey(leg.segments.at(-1), sort);
      case 'duration': return leg.durationMinutes;
      case 'emissions': return (stage === 'return' ? legEmissions(leg) : offer.emissionsKg) ?? Infinity;
      default: return 0;
    }
  };
  return offers.map(offer => ({offer, key:keyFor(offer)}))
    .sort((left, right) => left.key - right.key || compareCheapest(left.offer, right.offer))
    .map(({offer}) => offer);
}

export function searchFlights(input, seed, exactOfferId, {includeFacets = false} = {}) {
  const query = validateQuery(input, seed.places);
  const { tripType, searchLegs, travellers, cabin, currency, filters, sort, stage, selectedOutboundId, page, pageSize } = query;
  const airports = new Map(seed.places.filter(place => place.kind === 'airport').map(place => [place.id, place]));
  let offers;
  if (seed.offersFor) {
    offers = seed.offersFor(query);
  } else {
    offers = fixtureOffers(query,seed);
  }
  const candidates = offers
    .filter(offer => offer.legs.length === searchLegs.length &&
      offer.legs.every((leg, index) => matchesLegRoute(leg, searchLegs[index], cabin) &&
        departureDate(leg,airports)===searchLegs[index].departDate) &&
      legsInOrder(offer.legs))
    .map(offer => offerInCurrency(offer, currency, seed.exchangeRates));
  const legIndex = stage === 'return' ? 1 : 0;
  const compatible = stage === 'return' ? candidates.filter(offer => offer.legs[0].id === selectedOutboundId) : candidates;
  const matches = compatible.filter(offer => matchesFilters(offer, filters, airports, seed.airlines, legIndex));

  if (exactOfferId !== undefined) {
    const offer = matches.find(o => o.id === exactOfferId && (stage !== 'return' || o.legs[0].id === selectedOutboundId));
    if (!offer) throw new FlightSearchError('offerId', 'Selected offer is no longer available for this search.', 409);
    return offer;
  }
  const visible = stage !== 'return' && tripType === 'round_trip' ? cheapestByOutbound(matches) : matches;
  if (stage === 'return' && compatible.length === 0) {
    throw new FlightSearchError('selectedOutboundId', 'The selected outbound has no compatible return offer.', 409);
  }
  const minPrice = visible.reduce((minimum, { totalPrice }) =>
    minimum === null || totalPrice.amountMinor < minimum.amountMinor ? totalPrice : minimum, null);
  const offset = (page - 1) * pageSize;
  const items = sortOffers(visible, sort, stage, airports).slice(offset, offset + pageSize);
  const response = {results:{items, total:visible.length, page, pageSize}, minPrice};
  if (includeFacets) response.facets = flightFacets(compatible, airports, seed.airlines, currency, legIndex);
  return response;
}

export {localDateTime,validateQuery, validateCurrency, validateTravellers, validateFilters, requireQuery, isLocalDate, convertMoney, matchesFilters, offerInCurrency, compareCheapest};
