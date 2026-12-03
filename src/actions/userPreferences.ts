"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { validateTicker } from "./ticker";

async function getCookieList(key: string): Promise<string[]> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(key)?.value || "";
  return raw ? raw.split(",").filter(Boolean) : [];
}

async function setCookieList(key: string, list: string[]) {
  const cookieStore = await cookies();
  cookieStore.set(key, list.join(","), { path: "/", maxAge: 60 * 60 * 24 * 90 });
}

const limits = { watchlist: 20, compare: 4 } as const;

async function updateList(name: keyof typeof limits, symbol: string, add: boolean) {
  const key = "ledger_" + name;
  const normalized = symbol.trim().toUpperCase();
  const current = await getCookieList(key);
  if (current.includes(normalized) === add) return { success: true };
  if (add && !(await validateTicker(normalized))) return { success: false, error: "Ticker not found" };
  const next = add ? [...current, normalized].slice(-limits[name]) : current.filter(s => s !== normalized);
  await setCookieList(key, next);
  revalidatePath("/" + name);
  return { success: true };
}

export async function addWatchlist(symbol: string) { return updateList("watchlist", symbol, true); }
export async function removeWatchlist(symbol: string) { return updateList("watchlist", symbol, false); }
export async function addCompare(symbol: string) { return updateList("compare", symbol, true); }
export async function removeCompare(symbol: string) { return updateList("compare", symbol, false); }
export async function getWatchlist() { return getCookieList("ledger_watchlist"); }
export async function getCompareList() { return getCookieList("ledger_compare"); }
