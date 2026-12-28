/**
 * Accounts can have different currencies. There are no exchange rates, so amounts in
 * different ones are never added together: a view shows one currency at a time.
 *
 * What people make themselves (a budget category, a goal, a planned payment) belongs to
 * one currency. As long as there's only one, that isn't written down: it's simply the
 * one that everything has.
 *
 * Treeline's plugins for budgets, goals, subscriptions, cash flow and emergency funds
 * all have this same file.
 */
import type { PluginSDK } from "@treeline-money/plugin-sdk";

/** The one from Settings comes first. */
export function inOrder(currencies: string[], userCurrency: string): string[] {
  return [...new Set(currencies)].sort(
    (a, b) => Number(b === userCurrency) - Number(a === userCurrency) || a.localeCompare(b),
  );
}

/** The currency of these accounts, if they all have the same one. */
export async function currencyOfAccounts(sdk: PluginSDK, ids: string[]): Promise<string | null> {
  if (ids.length === 0) return null;
  const rows = await sdk.query<unknown[]>(
    `SELECT DISTINCT currency FROM accounts WHERE account_id IN (${ids.map(() => "?").join(", ")})`,
    ids,
  );
  return rows.length === 1 ? ((rows[0][0] as string) || null) : null;
}

/**
 * The currencies to choose from: those in `source` ("accounts" or "transactions"), and
 * those of what's in `tables`. When there turn out to be several, everything in those
 * tables that doesn't say which one it has gets the usual one: from Settings, if there's
 * an account that has it. `decide` can do better than that before, for what says which
 * accounts it's about.
 */
export async function loadCurrencies(
  sdk: PluginSDK,
  source: "accounts" | "transactions",
  tables: string[] = [],
  decide?: () => Promise<void>,
): Promise<string[]> {
  const user = sdk.currency.getUserCurrency();
  const distinct = async (table: string) => {
    const rows = await sdk.query<unknown[]>(
      `SELECT DISTINCT currency FROM ${table} WHERE currency IS NOT NULL AND currency != ''`,
    );
    return rows.map((row) => String(row[0]));
  };
  const used = inOrder(await distinct(source), user);
  const planned = (await Promise.all(tables.map(distinct))).flat();
  const all = inOrder([...used, ...planned], user);
  if (all.length === 0) return [user];

  if (all.length > 1) {
    const usual = used[0] ?? all[0];
    const undecided = async (table: string) => {
      const [row] = await sdk.query<unknown[]>(`SELECT COUNT(*) FROM ${table} WHERE currency IS NULL`);
      return Number(row?.[0]) > 0;
    };
    for (const table of tables) {
      if (!(await undecided(table))) continue;
      await decide?.();
      if (!(await undecided(table))) continue;
      await sdk.execute(`UPDATE ${table} SET currency = ? WHERE currency IS NULL`, [usual]);
    }
  }
  return all;
}

/** Banks can also have points or miles. In SimpleFIN, those are a web address. */
export function currencyName(currency: string): string {
  return currency.split("/").filter(Boolean).pop() ?? currency;
}
