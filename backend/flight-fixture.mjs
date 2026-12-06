import { readFileSync } from 'node:fs';

const fixtureUrl = new URL('../docs/contracts/flight-roundtrip.fixture.json', import.meta.url);
export const flightFixture = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
