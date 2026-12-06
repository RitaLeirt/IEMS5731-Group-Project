import type { Cabin, TripType } from '../types';
import { single, type Travellers, type FlightQuery, type Filters, type PlaceRef } from './api';
export type ExtraLeg = {origin:string; destination:string; departDate:string};
export interface SearchState {
  extraLegs?: ExtraLeg[];
  origin: string;
  destination: string;
  tripType: TripType;
  cabin: Cabin;
  depart: string;
  returnDate: string;
  travellers: Travellers;
  currency: string;
  filters: Filters;
  sort: string;
}
export const defaults: SearchState = {
  origin: 'HKG',
  destination: 'PVG',
  tripType: 'round_trip',
  cabin: 'economy',
  depart: '2027-01-08',
  returnDate: '2027-01-15',
  travellers: single,
  currency: 'USD',
  filters: {},
  sort: 'best'
};
export const ref = (id: string): PlaceRef => ({
  kind: /^[A-Z0-9]{3}$/.test(id) ? 'airport' : 'city',
  id
});
const legacyId = (s: string) => s.match(/\(([A-Z0-9]{3})\)$/)?.[1] ?? s;
const originalDemoRoute = {origin:'PVG', destination:'HKG', depart:'2027-01-07', returnDate:'2027-01-14'};
export function readSearch(params: URLSearchParams, scope: 'flights' | 'explore' | 'stays' = 'flights'): SearchState {
  const originParam = params.get('origin');
  const destinationParam = params.get('destination');
  const origin = originParam === null ? null : legacyId(originParam);
  const destination = destinationParam === null ? null : legacyId(destinationParam);
  const route = scope === 'stays' || origin === originalDemoRoute.origin ||
      (scope === 'flights' && destination === originalDemoRoute.destination)
    ? originalDemoRoute : defaults;
  const result: SearchState = {
    ...defaults,
    ...route,
    origin: origin ?? route.origin,
    destination: destination ?? route.destination,
    travellers: {
      ...single
    },
    filters: {} as Filters
  };
  for (const k of ['depart', 'returnDate', 'currency', 'sort'] as const) result[k] = params.get(k) ?? result[k];
  result.tripType = params.get('tripType') === 'one_way' ? 'one_way' : 'round_trip';
  if (params.get('tripType') === 'multi_city') {
    result.tripType = 'multi_city';
    try {
      const legs:unknown = JSON.parse(params.get('legs') ?? '[]');
      result.extraLegs = Array.isArray(legs) && legs.every(l => l && ['origin','destination','departDate'].every(k => typeof l[k] === 'string')) ? legs : [];
    } catch {result.extraLegs = [];}
  }
  result.cabin = (params.get('cabin') ?? 'economy') as Cabin;
  for (const k of Object.keys(single) as (keyof Travellers)[]) result.travellers[k] = Number(params.get(k) ?? single[k]);
  for (const k of ['maxStops', 'minCarryOn', 'minCheckedBags', 'minLayoverMinutes', 'maxLayoverMinutes', 'maxDurationMinutes'] as const) if (params.has(k)) result.filters[k] = Number(params.get(k));
  for (const k of ['airlineCodes', 'allianceCodes','connectingAirportIds'] as const) if (params.get(k)) result.filters[k] = params.get(k)!.split(',');
  for (const k of ['minPrice', 'maxPrice'] as const) if (params.has(k)) result.filters[k] = {
    amountMinor: Number(params.get(k)),
    currency: result.currency
  };
  if (params.get('lowerEmissionsOnly') === 'true') result.filters.lowerEmissionsOnly = true;
  if (params.has('timeWindows')) {
    try {const windows = JSON.parse(params.get('timeWindows')!); if (Array.isArray(windows)) result.filters.timeWindows = windows.filter(w => w && typeof w === 'object');} catch { /* An unparseable optional window has no usable value. */ }
  }
  return result;
}
export function paramsFor(s: SearchState) {
  const p = new URLSearchParams({
    origin: s.origin,
    destination: s.destination,
    depart: s.depart,
    returnDate: s.returnDate,
    tripType: s.tripType,
    cabin: s.cabin,
    currency: s.currency,
    sort: s.sort
  });
  if (s.tripType === 'multi_city') p.set('legs', JSON.stringify(s.extraLegs ?? []));
  for (const [k, v] of Object.entries(s.travellers)) p.set(k, String(v));
  for (const [k, v] of Object.entries(s.filters)) if (v !== undefined) p.set(k, k === 'timeWindows' ? JSON.stringify(v) : typeof v === 'object' && !Array.isArray(v) ? String(v.amountMinor) : String(v));
  return p;
}
export function flightQuery(s: SearchState): FlightQuery {
  const origin = ref(s.origin),
    destination = ref(s.destination);
  const legs = [{
    origin,
    destination,
    departDate: s.depart
  }];
  if (s.tripType === 'round_trip') legs.push({
    origin: destination,
    destination: origin,
    departDate: s.returnDate
  });
  if (s.tripType === 'multi_city') for (const l of s.extraLegs ?? []) legs.push({origin:ref(l.origin), destination:ref(l.destination), departDate:l.departDate});
  return {
    legs,
    tripType: s.tripType,
    cabin: s.cabin,
    travellers: s.travellers,
    currency: s.currency,
    filters: s.filters,
    sort: s.sort
  };
}
export function navigationQuery(search: string, destination: string) {
  const p = new URLSearchParams(search);
  for (const k of ['out', 'offer', 'quote', 'tab', 'view', 'page', 'selected', 'stayPage', 'source']) p.delete(k);
  if (destination !== '/flights' && p.get('tripType') === 'multi_city') {p.delete('legs');p.delete('timeWindows');p.set('tripType','round_trip');p.delete('returnDate');p.delete('depart');}
  const hotel = destination === '/hotels',
    rental = destination === '/vacation-rentals';
  if (!hotel) for (const k of ['hotelClasses', 'rooms']) p.delete(k);
  if (!rental) for (const k of ['propertyTypes', 'minBedrooms', 'minBathrooms']) p.delete(k);
  if (!hotel && !rental) for (const k of ['amenityCodes', 'minRating', 'minNightlyPrice', 'maxNightlyPrice', 'staySort']) p.delete(k);
  return p.toString();
}
