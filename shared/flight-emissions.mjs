export function legEmissions(leg) {
  return leg.segments.length > 0 && leg.segments.every(segment => Number.isFinite(segment.emissionsKg))
    ? leg.segments.reduce((sum, segment) => sum + segment.emissionsKg, 0)
    : null;
}

export function compareEmissions(estimate, typical) {
  if (estimate === null || !Number.isFinite(typical) || typical <= 0) return null;
  const percent = Math.round((estimate / typical - 1) * 100);
  const level = percent < -5 ? 'lower' : percent > 5 ? 'higher' : 'typical';
  return {percent, level};
}
