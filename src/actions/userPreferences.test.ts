import { beforeEach, expect, it, vi } from "vitest";
import {
  addWatchlist,
  addCompare,
  removeWatchlist,
  removeCompare,
} from "./userPreferences";
const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  validate: vi.fn(),
}));
vi.mock("./ticker", () => ({ validateTicker: state.validate }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ value: state.cookies.get(name) }),
    set: (name: string, value: string) => state.cookies.set(name, value),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
beforeEach(() => {
  state.cookies.clear();
  state.validate.mockReset().mockResolvedValue(true);
});
it.each([
  ["ledger_watchlist", addWatchlist, removeWatchlist],
  ["ledger_compare", addCompare, removeCompare],
] as const)(
  "repeated add and remove are idempotent on %s",
  async (key, add, remove) => {
    await add(" aapl ");
    await add("AAPL");
    expect(state.cookies.get(key)).toBe("AAPL");
    await remove("aapl");
    await remove("AAPL");
    expect(state.cookies.get(key)).toBe("");
    expect(state.validate).toHaveBeenCalledTimes(1);
  },
);
