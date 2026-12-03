export const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
export const sd = (a: number[]) => {
  const avg = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - avg) ** 2, 0) / (a.length - 1));
};
function ranks(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return values.map((x) => (sorted.indexOf(x) + sorted.lastIndexOf(x)) / 2 + 1);
}
export function rankIC(scores: number[], returns: number[]) {
  const a = ranks(scores),
    b = ranks(returns);
  if (a.length < 2 || a.every((v) => v === a[0]) || b.every((v) => v === b[0]))
    return null;
  const ma = mean(a),
    mb = mean(b);
  return (
    a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0) /
    ((a.length - 1) * sd(a) * sd(b))
  );
}

export function summarizeIC(monthly: (number | null)[]) {
  const valid = monthly.filter((v): v is number => v !== null);
  const meanIC = valid.length ? mean(valid) : null;
  let tStatistic: number | null = null;
  if (meanIC !== null && valid.length > 1) {
    // Zero residuals at absent months preserve calendar lag distances.
    const residuals = monthly.map((v) => (v === null ? 0 : v - meanIC));
    let variance = residuals.reduce((sum, d) => sum + d * d, 0) / valid.length;
    for (let k = 1; k <= 3; k++) {
      const pairs = residuals
        .slice(k)
        .reduce((sum, d, i) => sum + d * residuals[i], 0);
      variance += (2 * (1 - k / 4) * pairs) / valid.length;
    }
    if (variance > 0) tStatistic = meanIC / Math.sqrt(variance / valid.length);
  }
  return {
    months: monthly.length,
    validMonths: valid.length,
    meanIC,
    hacLags: 3,
    tStatistic,
  };
}
