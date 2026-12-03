import { afterEach, expect, it, vi } from "vitest";
import { YahooProvider } from "./yahoo";
afterEach(() => vi.unstubAllGlobals());
it("reads the issuer name from price and identifies the CEO by title", async () => {
  vi.stubGlobal("fetch", async (url: string) =>
    url.includes("quoteSummary")
      ? Response.json({
          quoteSummary: {
            result: [
              {
                price: { longName: "Example Corp" },
                assetProfile: {
                  companyOfficers: [
                    { name: "Treasurer", title: "CFO" },
                    { name: "Executive", title: "CEO & President" },
                  ],
                },
              },
            ],
          },
        })
      : Response.json({}),
  );
  expect(await new YahooProvider().getProfile("EX")).toMatchObject({
    companyName: "Example Corp",
    ceoName: "Executive",
  });
});
it("keeps gifts distinct from insider purchases and sales", async () => {
  const transactions = [
    "Stock Gift",
    "Sale at price 120",
    "Purchase at price 90",
  ].map((transactionText) => ({ transactionText }));
  vi.stubGlobal("fetch", async (url: string) =>
    url.includes("quoteSummary")
      ? Response.json({
          quoteSummary: { result: [{ insiderTransactions: { transactions } }] },
        })
      : Response.json({}),
  );
  expect(
    (await new YahooProvider().getInsiderTrades("EX")).map(
      (t) => t.transactionType,
    ),
  ).toEqual(["Other", "Sale", "Purchase"]);
});
it("keeps distinct intraday timestamps and requests an explicit buffered five-year window", async () => {
  const fetcher = vi.fn(async () =>
    Response.json({
      chart: {
        result: [
          {
            timestamp: [1704205800, 1704206100],
            indicators: { quote: [{ close: [10, 11] }] },
          },
        ],
      },
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const provider = new YahooProvider();
  const bars = await provider.getPriceHistory("EX", "1D");
  expect(bars[0].date).not.toBe(bars[1].date);
  await provider.getPriceHistory("EX", "5Y");
  expect(fetcher).toHaveBeenLastCalledWith(
    expect.stringContaining("period1="),
    expect.anything(),
  );
});
it.each([
  [undefined, 40],
  [{ raw: 0 }, 18],
  [{ raw: "" }, 40],
  [{ raw: 0.1 }, 32],
])(
  "preserves missing versus reported zero revenue growth (%j)",
  async (revenueGrowth, expected) => {
    const { computeGrowth } = await import("../scoring");
    const result = {
      summaryDetail: { marketCap: 100 },
      defaultKeyStatistics: { priceToBook: 2 },
      financialData: { returnOnEquity: 0.2, revenueGrowth },
    };
    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("quoteSummary")
        ? Response.json({ quoteSummary: { result: [result] } })
        : Response.json({}),
    );
    expect(computeGrowth(await new YahooProvider().getMetrics("EX"))).toBe(
      expected,
    );
  },
);
