type Observation = { endDate: string; correlations: (number | null)[] };

// ISO trading dates. An outcome ending on the signal day is conservatively unavailable.
export function selectWeights(history: Observation[], signalDate: string): number | null {
  const available = history.filter(row => row.endDate < signalDate);
  if (available.length < 24) return null;
  let selected = 0;
  let best = -Infinity;
  for (let i = 0; i < available[0].correlations.length; i++) {
    let sum = 0;
    for (const row of available) {
      const value = row.correlations[i];
      if (value === null) { sum = -Infinity; break; }
      sum += value;
    }
    if (sum > best) { best = sum; selected = i; }
  }
  return selected;
}
