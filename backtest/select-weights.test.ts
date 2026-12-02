import { expect, it } from "vitest";
import { selectWeights } from "./select-weights";
const history = Array.from({length: 24}, (_, i) => ({
  endDate: new Date(Date.UTC(2020, i + 1, 0)).toISOString().slice(0, 10),
  correlations: [0.01, 0],
}));
it("requires 24 fully matured monthly outcomes", () => {
  expect(selectWeights(history, "2021-12-31")).toBeNull();
  expect(selectWeights(history, "2022-01-03")).toBe(0);
});
it("ignores same-day and future labels even when they reverse the winner", () => {
  const later = ["2022-01-03", "2022-02-28"].map(endDate => ({endDate, correlations: [-1, 1]}));
  expect(selectWeights([...history, ...later], "2022-01-03")).toBe(0);
  expect(selectWeights([...history, ...later], "2022-03-01")).toBe(1);
});
