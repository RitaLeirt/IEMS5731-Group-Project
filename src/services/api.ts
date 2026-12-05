import { useEffect, useState } from 'react';
export type Money = {
  amountMinor: number;
  currency: string;
};
export type PlaceRef = {
  kind: 'airport' | 'city';
  id: string;
};
export type Place = PlaceRef & {
  name: string;
  airportCode: string | null;
  cityId?: string;
  location: {
    lat: number;
    lng: number;
  };
};
export type Travellers = {
  adults: number;
  children: number;
  infantsInSeat: number;
  infantsOnLap: number;
};
export type TimeWindow = {legIndex:number;event:'arrival'|'departure';startMinute:number;endMinute:number};
export type Filters = {
  connectingAirportIds?:string[];
  timeWindows?:TimeWindow[];
  maxStops?: number;
  airlineCodes?: string[];
  allianceCodes?: string[];
  minCarryOn?: number;
  maxPrice?: Money;
  minPrice?: Money;
  maxDurationMinutes?: number;
};
export type Segment = {
  id: string;
  flightNumber: string;
  marketingAirlineCode: string;
  origin: PlaceRef;
  destination: PlaceRef;
  departAt: string;
  arriveAt: string;
  aircraft: string | null;
};
export type Leg = {
  id: string;
  segments: Segment[];
  durationMinutes: number;
  stops: number;
};
export type Offer = {
  id: string;
  legs: Leg[];
  totalPrice: Money;
  bestScore: number;
  fareOptions: {
    id: string;
    label: string;
    providerLabel: string;
    carryOnIncluded?:number|null; checkedBagsIncluded?:number|null;
    baggageNote?:string; refundable?:boolean; changeFee?:Money; termsNote?:string;
    totalPrice: Money;
  }[];
};
export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};
export type FlightQuery = {
  tripType: string;
  legs: {
    origin: PlaceRef;
    destination: PlaceRef;
    departDate: string;
  }[];
  travellers: Travellers;
  cabin: string;
  currency: string;
  filters: Filters;
  sort: string;
};
export type FlightResults = {
  results: Page<Offer>;
  minPrice: Money | null;
};
export const single: Travellers = {
  adults: 1,
  children: 0,
  infantsInSeat: 0,
  infantsOnLap: 0
};
export const money = (v: Money | null | undefined) => v ? ({
  USD: 'US$',
  CNY: 'CN¥',
  TWD: 'NT$'
}[v.currency] ?? v.currency + ' ') + (v.amountMinor / 100).toLocaleString('en-US', {
  minimumFractionDigits: v.amountMinor % 100 ? 2 : 0,
  maximumFractionDigits: 2
}) : 'Unavailable';
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}
export async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch('/api/v1' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body),
    signal
  });
  const data = await res.json();
  if (!res.ok) throw new ApiError(res.status, data.error?.code ?? 'HTTP_ERROR', data.error?.message ?? 'HTTP ' + res.status);
  return data;
}
export function useApi<T>(path: string | null, body?: unknown) {
  const encoded = JSON.stringify(body);
  const key = JSON.stringify([path, encoded]);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    key: string;
    attempt: number;
    data?: T;
    error?: Error;
  }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    request<T>(path, encoded === undefined ? undefined : JSON.parse(encoded), controller.signal).then(data => {
      if (!controller.signal.aborted) setState({
        key,
        attempt,
        data
      });
    }).catch(error => {
      if (!controller.signal.aborted) setState({
        key,
        attempt,
        error
      });
    });
    return () => controller.abort();
  }, [key, path, encoded, attempt]);
  const current = state?.key === key && state.attempt === attempt ? state : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: !!path && !current,
    retry: () => setAttempt(n => n + 1)
  };
}
export type Groups = {
  groups: {
    key: string;
    label: string;
    options: {
      code: string;
      label: string;
    }[];
  }[];
};
export function dayOffset(date: string, delta: number) {
  return new Date(Date.parse(date) + delta * 86400000).toISOString().slice(0, 10);
}
