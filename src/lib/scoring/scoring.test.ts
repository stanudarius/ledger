import { describe, expect, it, vi } from "vitest";
import type { AnalystRatings, Metrics } from "../providers";
import { YahooProvider } from "../providers/yahoo";
import {
  computeComposite,
  computeGrowth,
  computeQuality,
  computeValue,
} from "./index";

const metrics = (fields: Partial<Metrics> = {}) => ({
  marketCap: NaN,
  beta: NaN,
  roe: NaN,
  roa: NaN,
  peRatio: NaN,
  pbRatio: NaN,
  eps: NaN,
  dividendYield: NaN,
  revenueGrowthYoy: NaN,
  ...fields,
});
const ratings = (targetMean: number): AnalystRatings => ({
  targetMean,
  targetLow: 0,
  targetHigh: 0,
  targetMedian: 0,
  strongBuy: 0,
  buy: 0,
  hold: 0,
  sell: 0,
  strongSell: 0,
  recommendationMean: 0,
  recommendationKey: "",
});

describe("scorecard", () => {
  it("uses the documented weights and rounds each component", () => {
    const m = metrics({
      peRatio: 20,
      pbRatio: 5,
      roe: 10,
      roa: 4,
      dividendYield: 0.02,
      revenueGrowthYoy: 20,
    });
    expect(computeValue(m, ratings(110), 100)).toBe(49);
    expect(computeGrowth(m)).toBe(37);
    expect(computeQuality(m)).toBe(24);
    expect(computeComposite(49, 37, 24)).toBe(39);
  });
  it("falls back to neutral when all inputs are missing", () => {
    expect(computeValue(metrics(), null, 0)).toBe(50);
    expect(computeGrowth(metrics())).toBe(50);
    expect(computeQuality(metrics())).toBe(50);
  });
  it("counts known losses, negative book and negative returns as zero", () => {
    const m = metrics({ eps: -1, peRatio: 0, pbRatio: -1, roa: -1, roe: -1 });
    expect(computeValue(m, null, 0)).toBe(0);
    expect(computeQuality(m)).toBe(0);
    expect(computeGrowth(m)).toBe(0);
    expect(computeValue(metrics({ peRatio: -1 }), null, 1)).toBe(0);
  });
  it("distinguishes zero from missing according to each input's eligibility", () => {
    const m = metrics({
      eps: 0,
      peRatio: 0,
      pbRatio: 0,
      roe: 0,
      roa: 0,
      revenueGrowthYoy: 0,
      dividendYield: 0,
    });
    expect(computeValue(m, ratings(100), 0)).toBe(50);
    expect(computeValue(m, ratings(0), 100)).toBe(50);
    expect(computeValue(m, ratings(200), 100)).toBe(100);
    expect(computeGrowth(m)).toBe(0);
    expect(computeQuality(m)).toBe(0);
  });
  it("renormalizes over available inputs", () => {
    expect(computeQuality(metrics({ roe: 10, dividendYield: -1 }))).toBe(15);
    expect(computeGrowth(metrics({ revenueGrowthYoy: 10 }))).toBe(25);
    expect(computeValue(metrics({ pbRatio: 5 }), null, 0)).toBe(60);
  });
  it("preserves monotonicity and bounds throughout the eligible input domains", () => {
    const series = Array.from({ length: 151 }, (_, i) => i + 1);
    const increasing = [
      (x: number) => computeValue(metrics(), ratings(x), 50),
      (x: number) => computeGrowth(metrics({ revenueGrowthYoy: x - 50 })),
      (x: number) => computeGrowth(metrics({ roe: x })),
      (x: number) => computeQuality(metrics({ roe: x })),
      (x: number) => computeQuality(metrics({ roa: x })),
      (x: number) => computeQuality(metrics({ dividendYield: x / 1000 })),
      (x: number) => computeComposite(Math.min(x, 100), 50, 50),
    ];
    const decreasing = [
      (x: number) => computeValue(metrics({ peRatio: x }), null, 1),
      (x: number) => computeValue(metrics({ pbRatio: x }), null, 1),
    ];
    for (const f of [...increasing, ...decreasing]) {
      const actual = series.map(f);
      expect(Math.min(...actual)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...actual)).toBeLessThanOrEqual(100);
      expect(actual).toEqual(
        [...actual].sort((a, b) => (increasing.includes(f) ? a - b : b - a)),
      );
    }
  });
  it("reports finite zero margin for a zero-revenue filing", async () => {
    const result = [
      ["annualTotalRevenue", 0],
      ["annualNetIncome", -10],
    ].map(([type, value]) => ({
      meta: { type: [type] },
      [type]: [{ asOfDate: "2020-12-31", reportedValue: { raw: value } }],
    }));
    vi.stubGlobal("fetch", async () =>
      Response.json({ timeseries: { result } }),
    );
    try {
      expect(
        await new YahooProvider().getIncomeStatementHistory("TEST"),
      ).toMatchObject([{ revenue: 0, netIncome: -10, netMargin: 0 }]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
