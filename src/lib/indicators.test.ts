import { expect, it } from "vitest";
import { rsi, macd } from "./indicators";
it("applies each new close once in Wilder's RSI smoothing", () => {
  expect(rsi([10, 11, 12, 10], 2)).toEqual([null, null, 100, 100 - 100 / 1.5]);
  expect(rsi([10, 10, 10], 2)).toEqual([null, null, 50]);
});
it("withholds the MACD histogram until the signal is available", () => {
  const { histogram } = macd([1, 2, 3, 4], 2, 3, 2);
  expect(histogram).toEqual([null, null, null, 0]);
});
