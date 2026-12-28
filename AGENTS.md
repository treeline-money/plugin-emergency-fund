# Emergency Fund Plugin

A Treeline plugin for tracking emergency fund runway based on your actual expenses.

## Key Files

| File | Purpose |
|------|---------|
| `manifest.json` | Plugin metadata (id: "emergency-fund") |
| `src/index.ts` | Plugin entry point |
| `src/EmergencyFundView.svelte` | Main UI component |
| `package.json` | Dependencies (includes `@treeline-money/plugin-sdk`) |

## Quick Commands

```bash
npm install          # Install dependencies
npm run build        # Build to dist/index.js
npm run dev          # Watch mode
tl plugin install .  # Install locally for testing
```

## Plugin Data

This plugin uses two tables:

```sql
-- Configuration (target months, linked accounts, expense settings)
CREATE TABLE IF NOT EXISTS plugin_emergency_fund.config (
  id VARCHAR PRIMARY KEY DEFAULT (uuid()),
  linked_goal_id VARCHAR,                        -- optional link to savings goal
  target_months DECIMAL(4,1),                    -- target runway in months
  target_months_override BOOLEAN DEFAULT false,  -- true if manually set
  fund_allocations JSON DEFAULT '[]',            -- [{account_id, type, value}]
  expense_account_ids JSON DEFAULT '[]',         -- accounts to analyze for expenses
  excluded_tags JSON DEFAULT '[]',               -- tags to exclude from expense calc
  lookback_months INTEGER DEFAULT 6,             -- months of expense history to analyze
  calculation_method VARCHAR DEFAULT 'mean',     -- mean, median, or trimmed
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  currency VARCHAR                               -- see below (migration 4)
)

-- Historical snapshots for tracking progress
CREATE TABLE IF NOT EXISTS plugin_emergency_fund.snapshots (
  snapshot_id VARCHAR PRIMARY KEY DEFAULT (uuid()),
  snapshot_date DATE NOT NULL,
  fund_balance DECIMAL(15,2) NOT NULL,
  monthly_expenses DECIMAL(15,2) NOT NULL,
  months_of_runway DECIMAL(4,1) NOT NULL,
  notes VARCHAR,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(snapshot_date)
)
```

## Currencies

Accounts can have different currencies, and there are no exchange rates. So the view shows
one currency at a time, with a switch that's only there if there are several
(`src/currencies.ts`, `src/CurrencyTabs.svelte`). Each
has a fund of its own, so a row in `config`. `currency` is NULL as long as there's only one. When a second one shows up, every row without
one gets the one of the accounts in the fund, or
else the usual one, from Settings.

## How It Works

1. User configures target months of runway (e.g., 6 months)
2. User links savings accounts that hold their emergency fund
3. Plugin calculates average monthly expenses from transaction history
4. Shows current runway: balance / average monthly expenses
5. Tracks progress over time with snapshots

## SDK Import

All types are imported from the npm package:

```typescript
import type { Plugin, PluginContext, PluginSDK } from "@treeline-money/plugin-sdk";
```

Views receive `sdk` via props:

```svelte
<script lang="ts">
  import type { PluginSDK } from "@treeline-money/plugin-sdk";

  interface Props {
    sdk: PluginSDK;
  }
  let { sdk }: Props = $props();
</script>
```

## SDK Quick Reference

| Method | What it does |
|--------|--------------|
| `sdk.query(sql)` | Read transactions, accounts, balances |
| `sdk.execute(sql)` | Write to config and snapshots tables |
| `sdk.toast.success/error/info(msg)` | Show notifications |
| `sdk.openView(viewId, props?)` | Navigate to another view |
| `sdk.onDataRefresh(callback)` | React when data changes |
| `sdk.emitDataRefresh()` | Notify other views data changed |
| `sdk.theme.current()` | Get "light" or "dark" |
| `sdk.settings.get/set()` | Persist settings |
| `sdk.currency.format(amount)` | Format as currency |

## Releasing

```bash
./scripts/release.sh 0.1.0   # Tags and pushes, GitHub Action creates release
```

## Full Documentation

See https://github.com/treeline-money/treeline
