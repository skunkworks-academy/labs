// Derive counts from the same approved records used by the cards and filter.
export function normalise(value) {
  return String(value ?? '').trim().toLowerCase();
}
export function availableLabs(records) {
  if (!Array.isArray(records)) throw new TypeError('catalog/labs.json must contain a JSON array');
  return records.filter(lab => normalise(lab?.status) === 'available');
}
export function catalogueMetrics(labs) {
  const distinct = new Map();
  for (const lab of labs) {
    const track = String(lab.track ?? '').trim();
    if (track && !distinct.has(normalise(track))) distinct.set(normalise(track), track);
  }
  return {
    tracks: [...distinct.values()].sort((a, b) => a.localeCompare(b, 'en-ZA')),
    totalMinutes: labs.reduce((sum, lab) => {
      const minutes = Number(lab.durationMinutes);
      return sum + (Number.isFinite(minutes) && minutes > 0 ? minutes : 0);
    }, 0),
  };
}
