import type { Money } from './api';
export type StaySummary = {
  id: string;
  kind: 'hotel' | 'rental';
  cityId: string;
  name: string;
  location: {
    lat: number;
    lng: number;
  };
  coverImageUrl: string | null;
  previewPhoto?: {
    url: string;
    sourceUrl: string;
    author: string;
    licenseUrl: string;
    licenseName: string;
    alt: string;
    isIllustrative: boolean;
  } | null;
  rating: number | null;
  reviewCount: number | null;
  nightlyPrice: Money | null;
  totalPrice: Money | null;
  amenityCodes: string[];
  hotelClass: number | null;
  propertyType: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  sleeps: number | null;
};
export type StayReview = {
  id: string;
  score: number;
  body: string;
  sourceLabel: string;
  topics: string[];
};
export type StayDetail = {
  item: StaySummary;
  description: string | null;
  photos: {
    id: string;
    url: string;
    alt: string;
    category: string;
    position: number;
    isIllustrative?: boolean;
  }[];
  reviews: StayReview[];
  reviewTotal: number;
  rates: {
    id: string;
    providerLabel: string;
    cancellable:boolean|null;
    cancellationNote?:string;
    feesNote?:string;
    nightlyPrice: Money;
    totalPrice: Money;
  }[];
  locationInfo: {
    neighborhood: string | null;
    summary: string | null;
    nearby: {
      id: string;
      name: string;
      category: string;
    }[];
  } | null;
};
