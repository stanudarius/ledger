import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  computeValue,
  computeGrowth,
  computeQuality,
  computeComposite,
} from "../src/lib/scoring/index.ts";

const directory = new URL("./results/", import.meta.url);
mkdirSync(directory, { recursive: true });
function read(name: string) {
  const [header, ...rows] = readFileSync(
    new URL("./data/" + name, import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n");
  const keys = header.split(",");
  return rows.map((line) =>
    Object.fromEntries(line.split(",").map((v, i) => [keys[i], v])),
  );
}
type Row = Record<string, string | number>;
function write(name: string, rows: Row[]) {
  writeFileSync(
    new URL(name, directory),
    [Object.keys(rows[0]), ...rows.map(Object.values)]
      .map((r) => r.join(","))
      .join("\n") + "\n",
  );
}
const filings = read("filings.csv");
const prices = read("prices.csv");
const stocks = [...new Set(filings.map((f) => f.ticker))].sort();
const months = [...new Set(prices.map((p) => p.date.slice(0, 7)))]
  .sort()
  .filter((m) => m >= "2020-04");
const observations = new Map(
  prices.map((p) => [[p.date.slice(0, 7), p.ticker, p.role].join("/"), p]),
);
function quote(month: string, ticker: string, role: string) {
  const result = observations.get([month, ticker, role].join("/"));
  if (!result) throw new Error(`Missing ${ticker} ${role} in ${month}`);
  return result;
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a: number[]) =>
  Math.sqrt(a.reduce((s, x) => s + (x - mean(a)) ** 2, 0) / (a.length - 1));
function ranks(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return values.map((x) => (sorted.indexOf(x) + sorted.lastIndexOf(x)) / 2 + 1);
}
function corr(a: number[], b: number[]) {
  const ma = mean(a),
    mb = mean(b);
  return (
    a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0) /
    ((a.length - 1) * sd(a) * sd(b))
  );
}
const ranksOut: Row[] = [],
  monthly: Row[] = [],
  ic: Row[] = [];
const drift = new Map<string, Record<string, number>>();
const weights = (names: string[], sign = 1) =>
  Object.fromEntries(names.map((n) => [n, sign / names.length]));
for (let t = 0; t < months.length - 1; t++) {
  const month = months[t],
    next = months[t + 1];
  const returns: Record<string, number> = {};
  for (const ticker of [...stocks, "SPY"])
    returns[ticker] =
      +quote(next, ticker, "execution").adjClose /
        +quote(month, ticker, "execution").adjClose -
      1;
  const ranked = [];
  for (const ticker of stocks) {
    const p = quote(month, ticker, "signal");
    if (+p.meanDollarVolume < 10_000_000) continue;
    const f = filings
      .filter(
        (f) => f.ticker === ticker && f.filed < p.date.replaceAll("-", ""),
      )
      .sort((a, b) => b.filed.localeCompare(a.filed))[0];
    if (!f) throw new Error("Missing eligible filing for " + ticker);
    const price = +p.rawClose,
      income = +f.income,
      eq = +f.equity;
    const eps = f.eps
      ? +f.eps
      : f.income && +f.shares > 0
        ? income / +f.shares
        : 0;
    const metrics = {
      eps,
      peRatio: eps > 0 ? price / eps : 0,
      pbRatio: f.shares && eq ? (price * +f.shares) / eq : 0,
      roe: f.income && eq ? (100 * income) / eq : 0,
      roa: f.income && +f.assets ? (100 * income) / +f.assets : 0,
      dividendYield: +p.yieldDecimal,
      revenueGrowthYoy:
        f.revenue && +f.previousRevenue > 0
          ? 100 * (+f.revenue / +f.previousRevenue - 1)
          : 0,
      marketCap: 0,
      beta: 0,
    };
    const value = computeValue(metrics, null, price),
      growth = computeGrowth(metrics),
      quality = computeQuality(metrics);
    ranked.push({
      ticker,
      signalDate: p.date,
      executionDate: quote(month, ticker, "execution").date,
      accession: f.accession,
      filed: f.filed,
      value,
      growth,
      quality,
      score: computeComposite(value, growth, quality),
      forwardReturn: returns[ticker],
    });
  }
  ranked.sort(
    (a, b) => a.score - b.score || a.ticker.localeCompare(b.ticker, "en"),
  );
  if (ranked.length < 5) throw new Error("Too few eligible securities");
  const groups: string[][] = Array.from({ length: 5 }, () => []);
  ranked.forEach((s, i) => {
    const q = Math.floor((i * 5) / ranked.length);
    groups[q].push(s.ticker);
    ranksOut.push({ month, ...s, quintile: q + 1 });
  });
  ic.push({
    month,
    ic: corr(
      ranks(ranked.map((s) => s.score)),
      ranks(ranked.map((s) => s.forwardReturn)),
    ),
  });
  const targets: Record<string, Record<string, number>> = Object.fromEntries(
    groups.map((g, i) => ["Q" + (i + 1), weights(g)]),
  );
  targets.spread = { ...weights(groups[4]), ...weights(groups[0], -1) };
  targets.equal = weights(ranked.map((s) => s.ticker));
  targets.SPY = { SPY: 1 };
  for (const [portfolio, w] of Object.entries(targets))
    for (const bps of [0, 5, 10, 20]) {
      const key = portfolio + bps,
        prev = drift.get(key) ?? {};
      const traded = [
        ...new Set([...Object.keys(prev), ...Object.keys(w)]),
      ].reduce((s, k) => s + Math.abs((w[k] ?? 0) - (prev[k] ?? 0)), 0);
      const gross = Object.entries(w).reduce(
        (s, [k, v]) => s + v * returns[k],
        0,
      );
      const net = gross - (traded * bps) / 10000;
      drift.set(
        key,
        Object.fromEntries(
          Object.entries(w).map(([k, v]) => [
            k,
            (v * (1 + returns[k])) / (1 + net),
          ]),
        ),
      );
      monthly.push({ month, next, portfolio, bps, gross, traded, net });
    }
}
const summary: Row[] = [];
for (const portfolio of [...new Set(monthly.map((r) => r.portfolio))])
  for (const bps of [0, 5, 10, 20]) {
    const rows = monthly.filter(
      (r) => r.portfolio === portfolio && r.bps === bps,
    );
    const a = rows.map((r) => +r.net);
    let wealth = 1,
      peak = 1,
      mdd = 0;
    for (const x of a) {
      wealth *= 1 + x;
      peak = Math.max(peak, wealth);
      mdd = Math.min(mdd, wealth / peak - 1);
    }
    summary.push({
      portfolio,
      bps,
      months: a.length,
      cagr: wealth ** (12 / a.length) - 1,
      annualVol: sd(a) * Math.sqrt(12),
      sharpe: (mean(a) / sd(a)) * Math.sqrt(12),
      maxDrawdown: mdd,
      meanMonthlyTraded: mean(rows.map((r) => +r.traded)),
    });
  }
const ics = ic.map((r) => +r.ic),
  avg = mean(ics);
let variance = mean(ics.map((x) => (x - avg) ** 2));
for (let k = 1; k <= 3; k++)
  variance +=
    (2 *
      (1 - k / 4) *
      ics.slice(k).reduce((s, x, i) => s + (x - avg) * (ics[i] - avg), 0)) /
    ics.length;
write("ic-summary.csv", [
  {
    months: ics.length,
    meanIC: avg,
    hacLags: 3,
    tStatistic: avg / Math.sqrt(variance / ics.length),
  },
]);
write("scores.csv", ranksOut);
write("monthly.csv", monthly);
write("summary.csv", summary);
write("ic.csv", ic);
function chart(name: string, title: string, keys: string[]) {
  const series = keys.map((k) => {
    let nav = 1;
    return [
      1,
      ...monthly
        .filter((r) => r.portfolio === k && r.bps === 10)
        .map((r) => (nav *= 1 + Number(r.net))),
    ];
  });
  const low = Math.floor(Math.min(...series.flat()) * 4) / 4,
    high = Math.ceil(Math.max(...series.flat()) * 4) / 4;
  const colors = ["#24769b", "#a54337", "#268657", "#8055a3", "#b07918"];
  const y = (v: number) => 210 - (150 * (v - low)) / (high - low);
  const paths = series
    .map(
      (v, j) =>
        `<polyline fill="none" stroke="${colors[j]}" stroke-width="2.4" points="${v.map((p, i) => `${60 + (610 * i) / (v.length - 1)},${y(p)}`).join(" ")}"/><text x="${65 + j * 118}" y="260" fill="${colors[j]}">${keys[j]}</text>`,
    )
    .join("");
  const ticks = Array.from({ length: 5 }, (_, i) => {
    const v = low + ((high - low) * i) / 4;
    return `<path d="M56 ${y(v)}h620" stroke="#ddd"/><text x="12" y="${y(v) + 4}">${v.toFixed(2)}</text>`;
  }).join("");
  writeFileSync(
    new URL(name, directory),
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="280" viewBox="0 0 720 280"><rect width="100%" height="100%" fill="white"/><g font-family="sans-serif" font-size="13" fill="#24323d"><text x="15" y="28" font-size="18">${title} · wealth per $1 · 10 bps/side</text>${ticks}${paths}<text x="60" y="236">Apr 2020</text><text x="618" y="236">Apr 2024</text></g></svg>\n`,
  );
}
chart("quintiles.svg", "Score quintiles", ["Q1", "Q2", "Q3", "Q4", "Q5"]);
chart("benchmarks.svg", "Spread and benchmarks", ["spread", "equal", "SPY"]);
