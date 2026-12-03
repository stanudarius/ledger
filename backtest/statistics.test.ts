import { expect, it } from "vitest";
import { rankIC, summarizeIC } from "./statistics";
it("treats a constant score or return as an unavailable monthly correlation", () => {
  expect(rankIC([1, 1, 1], [1, 2, 3])).toBeNull();
  expect(rankIC([2, 4, 8], [0, 0, 0])).toBeNull();
  expect(rankIC([2, 2, 4], [3, 3, 1])).toBeCloseTo(-1);
});
it("preserves calendar gaps in HAC autocovariances", () => {
  const result = summarizeIC([0, null, null, null, 1]);
  expect(result.validMonths).toBe(2);
  expect(result.meanIC).toBe(0.5);
  expect(result.tStatistic).toBeCloseTo(Math.sqrt(2));
  expect(summarizeIC([null, null]).meanIC).toBeNull();
  expect(summarizeIC([1, 1]).tStatistic).toBeNull();
});
