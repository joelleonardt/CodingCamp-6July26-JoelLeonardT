# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a single-page, client-side web application that allows users to record, review, and visualize personal expenses. It is built entirely with HTML, CSS, and Vanilla JavaScript — no build step, no framework, no backend. All data is persisted in the browser's LocalStorage.

The app renders a single `index.html` page, loads one CSS file from `css/` and one JS file from `js/`, and pulls Chart.js from a CDN. Everything runs in-browser, making it portable as a standalone file or served via any static file server.

### Design Goals

- **Zero dependencies beyond Chart.js**: no npm, no bundler, no transpiler.
- **Progressive enhancement**: the page is readable and functional before JS runs (static structure), and JS progressively layers behaviour on top.
- **Single source of truth**: LocalStorage is the canonical data store; the UI is always derived from it.
- **Minimal surface area**: one JS file owns all application logic and coordinates all DOM mutations.

---

## Architecture

The application follows a simple **read-from-store → compute → render** cycle. All state changes go through this cycle:

```
User Action
    │
    ▼
Validate (Validator module)
    │
    ▼
Mutate LocalStorage
    │
    ▼
Re-derive UI state (read all transactions + spending limit)
    │
    ▼
Re-render affected regions:
    ├─ Balance_Display
    ├─ Transaction_List
    ├─ Chart
    └─ Monthly_Summary (when visible)
```

Because the app is purely client-side and has no asynchronous I/O (LocalStorage is synchronous), the entire cycle completes within a single synchronous call stack after each user action. There is no state management library or reactive framework — every mutation calls a single `render()` coordinator function that rebuilds the affected DOM nodes.

### Component Diagram

```
┌─────────────────────────────────────────────────────┐
│                    index.html                        │
│                                                     │
│  ┌──────────────────────────────────────────────┐   │
│  │  Balance_Display  │  Spending_Limit Input    │   │
│  └──────────────────────────────────────────────┘   │
│                                                     │
│  ┌──────────────────┐  ┌────────────────────────┐   │
│  │   Input_Form     │  │        Chart           │   │
│  │  (name/amount/   │  │   (Chart.js pie chart) │   │
│  │   category)      │  └────────────────────────┘   │
│  └──────────────────┘                               │
│                                                     │
│  ┌──────────────────────────────────────────────┐   │
│  │  Sort Control  │  Transaction_List            │   │
│  │  (scrollable)                                 │   │
│  └──────────────────────────────────────────────┘   │
│                                                     │
│  ┌──────────────────────────────────────────────┐   │
│  │  Monthly_Summary (toggle view)               │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘

       ▲  reads / writes
       │
┌──────────────┐
│  LocalStorage │
│  transactions │
│  spendingLimit│
└──────────────┘
```

---

## Components and Interfaces

### 1. `Validator`

Responsible for validating `Input_Form` fields before any transaction is created.

```js
// Returns { valid: boolean, errors: { name?: string, amount?: string, category?: string } }
validate(name: string, amount: string, category: string): ValidationResult
```

Rules:
- `name`: must be a non-empty string (after trimming whitespace).
- `amount`: must be parseable as a finite positive number greater than zero.
- `category`: must be one of `"Food"`, `"Transport"`, `"Fun"`.

If any rule fails the function returns `valid: false` and populates the `errors` map with a human-readable message for each failing field.

### 2. `StorageService`

Thin wrapper around `window.localStorage`. Centralises the storage keys and JSON serialisation.

```js
StorageService.loadTransactions(): Transaction[]
StorageService.saveTransactions(transactions: Transaction[]): void
StorageService.loadSpendingLimit(): number | null
StorageService.saveSpendingLimit(limit: number | null): void
```

Storage keys:
- `"ebv_transactions"` → JSON array of Transaction objects.
- `"ebv_spending_limit"` → numeric string or absent/null.

### 3. `TransactionService`

Pure-logic module that operates on an in-memory array of transactions. Never touches the DOM.

```js
TransactionService.add(transactions, newTransaction): Transaction[]
TransactionService.remove(transactions, id): Transaction[]
TransactionService.computeTotal(transactions): number
TransactionService.groupByCategory(transactions): { Food: number, Transport: number, Fun: number }
TransactionService.groupByMonth(transactions): { [monthKey: string]: { label: string, total: number, items: Transaction[] } }
TransactionService.sort(transactions, option): Transaction[]
```

Sort options:
- `"amount_asc"`: sort by amount ascending; ties broken by `timestamp` ascending.
- `"amount_desc"`: sort by amount descending; ties broken by `timestamp` ascending.
- `"category_asc"`: sort by category A–Z; ties broken by `timestamp` ascending.
- Default (no sort): insertion order (by `timestamp` ascending).

### 4. `ChartManager`

Manages the Chart.js instance. Wraps creation and update so the rest of the app never touches the Chart.js API directly.

```js
ChartManager.init(canvasElement): void        // creates Chart instance
ChartManager.update(categoryTotals): void     // updates data and calls chart.update()
```

Only categories with a non-zero total are passed to Chart.js. If all totals are zero the chart shows an empty state message instead of a blank pie.

### 5. `BalanceDisplay`

DOM updater for the balance section.

```js
BalanceDisplay.render(total: number, spendingLimit: number | null): void
```

- Formats `total` to exactly 2 decimal places.
- Applies / removes the `exceeded` CSS class based on whether `total > spendingLimit` (and `spendingLimit` is set).

### 6. `TransactionListView`

DOM updater for the scrollable transaction list.

```js
TransactionListView.render(transactions: Transaction[], onDelete: (id) => void): void
```

- Clears and re-renders the full list on each call.
- Each item gets a delete button whose click handler calls `onDelete(transaction.id)`.
- Calls `window.confirm()` before invoking `onDelete` to require user confirmation.

### 7. `MonthlySummaryView`

DOM updater for the monthly summary panel.

```js
MonthlySummaryView.render(monthlyGroups): void
```

- Groups come from `TransactionService.groupByMonth()`.
- Months with no transactions are never included in the groups so they are never rendered.

### 8. `App` (main coordinator)

Instantiated once on `DOMContentLoaded`. Owns all event listeners and the top-level `render()` method.

```js
App.init(): void    // binds all event listeners, calls first render()
App.render(): void  // reads from LocalStorage, recomputes, re-renders all components
```

---

## Data Models

### Transaction

```js
{
  id: string,          // crypto.randomUUID() or Date.now().toString() fallback
  name: string,        // trimmed, non-empty
  amount: number,      // positive float, stored as number
  category: "Food" | "Transport" | "Fun",
  timestamp: number    // Date.now() at insertion time, used for stable sort tiebreaking
}
```

### SpendingLimit

Stored as a raw numeric string under `"ebv_spending_limit"`. Parsed to `number` on load; absent/empty key is treated as `null` (no limit set).

### LocalStorage Schema

| Key | Type | Description |
|-----|------|-------------|
| `ebv_transactions` | JSON string (array) | All Transaction objects |
| `ebv_spending_limit` | String (numeric) or absent | User-defined spending limit |

### Sort State

Not persisted. Held as a module-level variable in `App`:

```js
let currentSort = "default"; // "default" | "amount_asc" | "amount_desc" | "category_asc"
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction add-and-round-trip

*For any* valid transaction (non-empty name, positive amount, valid category), adding it via `TransactionService.add()` and then serializing/deserializing through `StorageService` SHALL produce a list that contains a transaction with identical `id`, `name`, `amount`, `category`, and `timestamp` fields.

**Validates: Requirements 1.2, 2.3**

### Property 2: Whitespace-only names are rejected

*For any* string composed entirely of whitespace characters, `Validator.validate()` SHALL return `valid: false` with an error on the `name` field, and the transaction list SHALL remain unchanged.

**Validates: Requirements 1.3, 1.4**

### Property 3: Non-positive amounts are rejected

*For any* numeric value that is zero or negative (e.g., `0`, `-0.01`, `-100`), `Validator.validate()` SHALL return `valid: false` with an error on the `amount` field, and the transaction list SHALL remain unchanged.

**Validates: Requirements 1.3, 1.4**

### Property 4: Balance invariant

*For any* list of transactions (including the empty list), `TransactionService.computeTotal()` SHALL return a value numerically equal to the arithmetic sum of all transaction amounts. The empty list SHALL produce `0`.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 5: Delete produces correct residual state

*For any* non-empty transaction list and any transaction in that list, `TransactionService.remove()` SHALL produce a list that (a) does not contain the removed transaction's `id`, (b) has length exactly one less than the original, and (c) has a `computeTotal` equal to the original total minus the deleted transaction's amount.

**Validates: Requirements 3.2, 3.3, 4.2**

### Property 6: Category totals partition the overall total

*For any* transaction list, the sum of all per-category totals produced by `TransactionService.groupByCategory()` SHALL equal `TransactionService.computeTotal()` on the same list.

**Validates: Requirements 5.1, 5.2**

### Property 7: Empty categories excluded from chart data

*For any* transaction list, every entry in the object returned by `TransactionService.groupByCategory()` that is used as chart data SHALL have a total strictly greater than zero — categories with no transactions SHALL be omitted.

**Validates: Requirements 5.3**

### Property 8: Sort produces a valid total order with timestamp tiebreaking

*For any* transaction list and any sort option (`amount_asc`, `amount_desc`, `category_asc`), the array returned by `TransactionService.sort()` SHALL satisfy the ordering constraint for every adjacent pair: amounts in the correct numeric direction, categories in alphabetical order respectively. Equal primary keys SHALL be further ordered by `timestamp` ascending.

**Validates: Requirements 7.1, 7.2**

### Property 9: Sort does not mutate the source data

*For any* transaction list and any sort option, `TransactionService.sort()` SHALL return a new array and SHALL NOT modify the original array or the data persisted in LocalStorage.

**Validates: Requirements 7.2**

### Property 10: Monthly grouping is a complete and disjoint partition

*For any* transaction list, `TransactionService.groupByMonth()` SHALL place every transaction in exactly one month group, no transaction shall appear in more than one group, and the sum of all group totals SHALL equal `TransactionService.computeTotal()`.

**Validates: Requirements 6.1, 6.2, 6.4**

### Property 11: Spending limit serialization round-trip

*For any* positive numeric spending limit value, `StorageService.saveSpendingLimit(x)` followed by `StorageService.loadSpendingLimit()` SHALL return a number numerically equal to `x`.

**Validates: Requirements 8.4**

### Property 12: Exceeded-limit highlight biconditional

*For any* total amount and any spending limit (including `null`), `BalanceDisplay.render()` SHALL apply the `exceeded` CSS class if and only if the spending limit is set (non-null) AND the total strictly exceeds the limit. When the limit is `null`, the class SHALL never be applied regardless of the total.

**Validates: Requirements 8.2, 8.3, 8.5**

---

## Error Handling

### Validation Errors

All input validation errors are surfaced inline, adjacent to the offending field. No `alert()` or modal is used. Error messages are cleared when the user modifies the field or successfully submits the form.

| Condition | Error Message |
|-----------|--------------|
| Item Name is empty or whitespace-only | "Item name is required." |
| Amount is empty | "Amount is required." |
| Amount is not a positive number | "Amount must be a positive number." |
| Category not selected | "Please select a category." |

### LocalStorage Errors

If `JSON.parse` of stored transactions fails (e.g., corrupted data), `StorageService.loadTransactions()` catches the error, logs a warning to `console.warn`, and returns an empty array so the app starts fresh rather than crashing.

If `JSON.parse` of the spending limit fails, `StorageService.loadSpendingLimit()` returns `null` so no limit is applied.

### Chart.js Not Available

If `window.Chart` is not defined (CDN blocked or offline), `ChartManager.init()` logs a warning and renders a `<p>` fallback message inside the canvas container: "Chart unavailable — please check your network connection."

### Delete Confirmation Failure

If the user dismisses the `window.confirm()` dialog, the delete is cancelled and no data is changed.

---

## Testing Strategy

### Unit Tests

Unit tests cover pure-logic modules that have no DOM dependency. These should be run with any browser-compatible test runner (e.g., Vitest with jsdom, or plain Mocha in Node).

Focused example-based tests:
- `Validator`: test each validation rule with concrete valid and invalid inputs.
- `TransactionService.computeTotal`: test with empty array, single item, multiple items.
- `TransactionService.sort`: test each sort option with a hand-crafted list including ties.
- `TransactionService.groupByMonth`: test transactions spanning multiple months and a single month.
- `StorageService`: test round-trip with mock `localStorage`.

### Property-Based Tests

Property-based tests use **fast-check** (available via CDN or npm) to generate random inputs and verify universal properties. Each test is configured to run a minimum of 100 iterations.

Each property test is tagged with:
```
// Feature: expense-budget-visualizer, Property N: <property text>
```

Properties to implement as property-based tests:

| Property | Test focus |
|----------|-----------|
| Property 1 | Transaction add-and-round-trip |
| Property 2 | Whitespace-only names are rejected |
| Property 3 | Non-positive amounts are rejected |
| Property 4 | Balance invariant |
| Property 5 | Delete produces correct residual state |
| Property 6 | Category totals partition the overall total |
| Property 7 | Empty categories excluded from chart data |
| Property 8 | Sort produces a valid total order with timestamp tiebreaking |
| Property 9 | Sort does not mutate the source data |
| Property 10 | Monthly grouping is a complete and disjoint partition |
| Property 11 | Spending limit serialization round-trip |
| Property 12 | Exceeded-limit highlight biconditional |

### Integration / Smoke Tests

- **Page load**: open `index.html` in each target browser; verify the chart renders, the balance shows `0.00`, and the transaction list is empty or populated from LocalStorage.
- **Chart.js CDN**: verify the `<script>` tag resolves and `window.Chart` is defined before `app.js` runs.
- **Cross-browser**: run the full example-based suite in Chrome, Firefox, Edge, and Safari using a manual or automated browser test harness (e.g., Playwright).

### Accessibility

- All form controls must have associated `<label>` elements.
- Error messages must be associated with their fields via `aria-describedby`.
- The delete button must have an accessible name (e.g., `aria-label="Delete [item name]"`).
- The pie chart canvas must have a descriptive `aria-label` and a text alternative summary for screen readers.
