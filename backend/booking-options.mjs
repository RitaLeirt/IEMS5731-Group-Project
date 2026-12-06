import { convertMoney, getFlightOffer, validateCurrency } from './flight-search.mjs';

export function bookingOptions(id, currency, store) {
  validateCurrency(currency);
  const offer = getFlightOffer(id, 'USD', store);
  const first = offer.legs[0].segments[0];
  const last = offer.legs[0].segments.at(-1);
  const cityName = ref => {
    const place = store.places.find(p => p.id === ref.id && p.kind === ref.kind);
    return store.places.find(p => p.id === place?.cityId && p.kind === 'city')?.name ?? place?.name ?? ref.id;
  };
  const codes = new Set(offer.legs.flatMap(l => l.segments.map(s => s.marketingAirlineCode)));
  const carriers = (store.airlines ?? []).filter(a => codes.has(a.code)).map(({code,name,logoUrl}) => ({code,name,logoUrl}));
  const result = {originName:cityName(first.origin), destinationName:cityName(last.destination), carriers, sellers:[], observations:[], isSimulated:true};
  if (store.profile !== 'demo' || !store.db || !offer.fareOptions.length) return result;
  const tables = store.db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('demo_booking_sellers','demo_booking_observations')").all();
  const has = name => tables.some(t => t.name === name);
  const scaled = factor => convertMoney({currency:'USD', amountMinor:Math.round(offer.totalPrice.amountMinor * factor)}, currency, store.exchangeRates);
  if (has('demo_booking_sellers')) {
    result.sellers = store.db.prepare('SELECT * FROM demo_booking_sellers ORDER BY markup_bps, name').all()
      .map(s => ({name:s.name,totalPrice:scaled(1 + s.markup_bps / 10000)}));
  }
  if (has('demo_booking_observations')) {
    result.observations = store.db.prepare('SELECT * FROM demo_booking_observations WHERE observed_on <= ? ORDER BY observed_on').all(first.departAt.slice(0,10))
      .map(p => ({date:p.observed_on,totalPrice:scaled(p.price_index / 100)}));
  }
  return result;
}
