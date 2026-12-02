// Run from the repository root with npm --prefix backtest run calibrate.
import { selectWeights } from "./select-weights.ts";
import { readFileSync } from "node:fs";
import { computeComposite } from "../src/lib/scoring/index.ts";

type Weights = [number, number, number];
type Stock = {
  ticker: string;
  value: number;
  growth: number;
  quality: number;
  realized: number;
};
const baseline: Weights = [40, 35, 25];
// Specify the candidates before fitting. Ties prefer the first candidate (baseline first).
const candidates: Weights[] = [
  baseline,
  [50, 25, 25],
  [50, 35, 15],
  [30, 45, 25],
  [40, 45, 15],
  [30, 35, 35],
  [40, 25, 35],
];
const [header, ...lines] = readFileSync(
  new URL("./results/scores.csv", import.meta.url),
  "utf8",
)
  .trim()
  .split("\n");
const keys = header.split(",");
const groups = new Map<string, Stock[]>();
const calendar = new Map<string, { signal: string; execution: string }>();
for (const line of lines) {
  const values = line.split(",");
  const row = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
  const stock = {
    ticker: row.ticker,
    value: +row.value,
    growth: +row.growth,
    quality: +row.quality,
    realized: +row.forwardReturn,
  };
  if (
    ![stock.value, stock.growth, stock.quality, stock.realized].every(
      Number.isFinite,
    ) ||
    computeComposite(stock.value, stock.growth, stock.quality) !== +row.score
  )
    throw new Error("Invalid score snapshot for " + row.ticker);
  const dates = calendar.get(row.month);
  if (
    dates &&
    (dates.signal !== row.signalDate || dates.execution !== row.executionDate)
  )
    throw new Error("Expected a shared US trading calendar");
  calendar.set(row.month, {
    signal: row.signalDate,
    execution: row.executionDate,
  });
  if (!groups.has(row.month)) groups.set(row.month, []);
  groups.get(row.month)!.push(stock);
}
const months = [...groups.keys()].sort();
function ranks(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return values.map((x) => (sorted.indexOf(x) + sorted.lastIndexOf(x)) / 2);
}
function rankIC(scores: number[], returns: number[]) {
  const a = ranks(scores),
    b = ranks(returns),
    center = (a.length - 1) / 2;
  const sumSquares = (v: number[]) =>
    v.reduce((s, x) => s + (x - center) ** 2, 0);
  const denominator = Math.sqrt(sumSquares(a) * sumSquares(b));
  return denominator
    ? a.reduce((s, x, i) => s + (x - center) * (b[i] - center), 0) / denominator
    : null;
}
function evaluate(stocks: Stock[], w: Weights) {
  const scores = stocks.map((s) =>
    w === baseline
      ? computeComposite(s.value, s.growth, s.quality)
      : Math.round(
          s.value * (w[0] / 100) +
            s.growth * (w[1] / 100) +
            s.quality * (w[2] / 100),
        ),
  );
  const sorted = stocks
    .map((stock, i) => ({ stock, score: scores[i] }))
    .sort(
      (a, b) =>
        a.score - b.score || a.stock.ticker.localeCompare(b.stock.ticker, "en"),
    );
  if (sorted.length < 5)
    throw new Error("At least five eligible stocks required");
  const targets = new Map<string, number>();
  for (const q of [0, 4]) {
    const sleeve = sorted.filter(
      (_, i) => Math.floor((i * 5) / sorted.length) === q,
    );
    for (const { stock } of sleeve)
      targets.set(stock.ticker, (q === 0 ? -1 : 1) / sleeve.length);
  }
  return {
    ic: rankIC(
      scores,
      stocks.map((s) => s.realized),
    ),
    targets,
  };
}
const evaluations = months.map((m) =>
  candidates.map((w) => evaluate(groups.get(m)!, w)),
);
// The final label cannot mature before any signal in this snapshot.
const history = months.slice(0, -1).map((_, i) => ({
  endDate: calendar.get(months[i + 1])!.execution,
  correlations: evaluations[i].map(e => e.ic),
}));
function simulate(adaptive: boolean) {
  let drift = new Map<string, number>(),
    nav = 1,
    count = 0,
    icSum = 0,
    valid = 0;
  const selections: Record<string, number> = {};
  for (let t = 0; t < months.length; t++) {
    const decision = selectWeights(history, calendar.get(months[t])!.signal);
    if (decision === null) continue;
    const selected = adaptive ? decision : 0;
    const label = candidates[selected].join("/");
    selections[label] = (selections[label] ?? 0) + 1;
    const { ic, targets } = evaluations[t][selected];
    const traded = [...new Set([...drift.keys(), ...targets.keys()])].reduce(
      (s, k) => s + Math.abs((targets.get(k) ?? 0) - (drift.get(k) ?? 0)),
      0,
    );
    const stocks = groups.get(months[t])!;
    const net =
      stocks.reduce(
        (s, r) => s + (targets.get(r.ticker) ?? 0) * r.realized,
        0,
      ) -
      traded * 0.001;
    if (net <= -1) throw new Error("Portfolio exhausted");
    drift = new Map(
      stocks.map((r) => [
        r.ticker,
        ((targets.get(r.ticker) ?? 0) * (1 + r.realized)) / (1 + net),
      ]),
    );
    if (ic !== null) {
      icSum += ic;
      valid++;
    }
    nav *= 1 + net;
    count++;
  }
  if (!count) throw new Error("Insufficient matured training history");
  return {
    months: count,
    validICMonths: valid,
    meanIC: valid ? icSum / valid : null,
    spreadCAGR: nav ** (12 / count) - 1,
    selections,
  };
}
console.log(
  JSON.stringify(
    { bpsPerSide: 10, fixed: simulate(false), adaptive: simulate(true) },
    null,
    2,
  ),
);
