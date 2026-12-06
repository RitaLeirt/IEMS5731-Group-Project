export function legEmissions(leg: {segments: readonly {emissionsKg?: number | null}[]}): number | null;
export function compareEmissions(estimate: number | null, typical?: number):
  {percent: number; level: 'lower' | 'typical' | 'higher'} | null;
