# Flight Search Demonstration — Frontend

High-fidelity educational frontend based on `Google_Flights_Five_Module_UI_API_PRD_v4.docx`. All flight, hotel, rental and review data is fictional.

## Run locally

Team planning: [page flows](docs/user-flows.md), [architecture](docs/architecture.md), [change specs and template](docs/changes/README.md).

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

## Scope

- P1 Flights Home
- P2 Search Results with Best/Cheapest, filters, price insight, expandable flight detail
- P4 Price calendar
- P5 Explore with destination detail
- P6 Hotels
- P7 Vacation rentals with all filter popovers from Chapter 22
- G1 Header, side menu, currency modal, settings
- Rental detail panel with Overview / Prices / Reviews / Photos / About tabs

## Map compliance

The app does **not** use Google Maps, Mapbox, or OpenStreetMap overseas tiles. To enable real compliant tiles, copy `.env.example` to `.env.local` and provide a Tianditu key:

```bash
VITE_TIANDITU_TK=your_tianditu_key_here
```

Without a key, the app renders a schematic map with identical marker interactions.

## Frontend-first architecture

The app currently uses `src/services/travelService.ts` as the mock-backed service layer. When the backend is ready, replace it with an HTTP implementation that calls `/api/v1/*` endpoints in the shared [implementation contracts](docs/contracts/README.md). Keep UI components behind the service boundary.

## Demo notice

This is not affiliated with Google. No real booking, payment, sign-in or passenger identity collection is implemented.
