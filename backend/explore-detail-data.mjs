import { convertMoney, isLocalDate, requireQuery, validateQuery } from './flight-search.mjs';

const dayMs = 86400000;
const travellerFields = ['adults', 'children', 'infantsInSeat', 'infantsOnLap'];
const refKey = ({ ref }) => [ref.kind, ref.id];

// Use the same key when writing and reading a snapshot. Presentation and observation dates are separate.
export function priceHistorySearchKey({ tripType, searchLegs, travellers, cabin, filters }) {
  const filterKey = {
    maxStops: filters.maxStops ?? null,
    maxDurationMinutes: filters.maxDurationMinutes ?? null,
    minCarryOn: filters.minCarryOn ?? 0,
  };
  for (const field of ['airlineCodes', 'allianceCodes', 'connectingAirportIds']) {
    filterKey[field] = [...new Set(filters[field])].sort();
  }
  for (const field of ['minPrice', 'maxPrice']) {
    const price = filters[field];
    filterKey[field] = price ? [price.currency, price.amountMinor] : null;
  }
  filterKey.timeWindows = (filters.timeWindows ?? [])
    .map(w => [w.legIndex, w.event, w.startMinute, w.endMinute])
    .sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1], 'en'));

  if (filters.minCheckedBags) filterKey.minCheckedBags = filters.minCheckedBags;
  if (filters.minLayoverMinutes !== undefined) filterKey.minLayoverMinutes = filters.minLayoverMinutes;
  if (filters.maxLayoverMinutes !== undefined) filterKey.maxLayoverMinutes = filters.maxLayoverMinutes;

  return JSON.stringify({
    tripType,
    legs: searchLegs.map(l => [refKey(l.origin), refKey(l.destination), l.departDate]),
    travellers: travellerFields.map(field => travellers[field]),
    cabin,
    filters: filterKey,
  });
}

function hasTable(db, name) {
  return Boolean(db?.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name));
}

export function readPriceHistory({ search, observedFrom, observedTo }, { db, places, profile }) {
  const query = validateQuery(search, places);
  requireQuery(['one_way', 'round_trip'].includes(query.tripType), 'search.tripType', 'Price history requires a one-way or round-trip search.');
  requireQuery(query.stage === 'outbound', 'search.stage', 'Price history requires an outbound search.');
  requireQuery(isLocalDate(observedFrom), 'observedFrom', 'Expected a valid observation start date.');
  requireQuery(isLocalDate(observedTo) && observedTo >= observedFrom &&
    (Date.parse(observedTo) - Date.parse(observedFrom)) / dayMs < 90,
    'observedTo', 'Invalid observation range (maximum 90 days).');

  if (profile !== 'demo' || !hasTable(db, 'flight_price_history')) return { points: [] };
  const rows = db.prepare(
    'SELECT observed_on, amount_minor, currency FROM flight_price_history ' +
    'WHERE search_key=? AND observed_on BETWEEN ? AND ? ORDER BY observed_on'
  ).all(priceHistorySearchKey(query), observedFrom, observedTo);
  return {
    points: rows.map(row => ({
      observedOn: row.observed_on,
      minPrice: convertMoney({ amountMinor: row.amount_minor, currency: row.currency }, query.currency),
      isSimulated: true,
    })),
  };
}

export function destinationFaqs(db, destinationId) {
  if (!hasTable(db, 'destination_faqs')) return [];
  const fields = 'f.id, f.category_code AS categoryCode, f.question, f.answer';
  const from = 'FROM destination_faqs f';
  const order = 'WHERE f.destination_id=? ORDER BY f.position,f.id';
  const query = hasTable(db, 'destination_faq_sources')
    ? `SELECT ${fields}, s.label AS sourceLabel, s.url AS sourceUrl ${from}
       LEFT JOIN destination_faq_sources s ON s.faq_id=f.id ${order}`
    : `SELECT ${fields} ${from} ${order}`;
  return db.prepare(query).all(destinationId).map(({sourceLabel,sourceUrl,...row}) => {
    const url = publicHttpsUrl(sourceUrl);
    return { ...row, isSimulated: true, ...(url && sourceLabel ? {source:{label:sourceLabel,url}} : {}) };
  });
}

function publicHttpsUrl(value) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
}

export function withBookingLinks(db, rates) {
  if (!rates.length || !hasTable(db, 'stay_rate_booking_links')) return rates;
  const find = db.prepare('SELECT booking_url FROM stay_rate_booking_links WHERE rate_id=?');
  return rates.map(rate => {
    const url = publicHttpsUrl(find.get(rate.id)?.booking_url);
    return url ? { ...rate, bookingUrl: url } : rate;
  });
}
