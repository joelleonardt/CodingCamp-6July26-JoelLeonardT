# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a single-page client-side expense tracker using HTML, CSS, and Vanilla JavaScript. The implementation follows a read-from-store → compute → render cycle. All logic modules are written in one JS file (`js/app.js`), styled in one CSS file (`css/style.css`), and wired together in `index.html`. Chart.js is loaded from CDN. All 12 correctness properties are covered by fast-check property-based tests.

---

## Tasks

- [x] 1. Set up project structure and static HTML scaffold
  - Create `index.html` with semantic HTML structure: Balance_Display section, Input_Form, sort control, Transaction_List container, Monthly_Summary container, Chart canvas, Spending_Limit input
  - Add CDN `<script>` tags for Chart.js and fast-check (for tests) before `js/app.js`
  - Create `css/style.css` with CSS reset, layout skeleton, and placeholder `.exceeded` class rule
  - Create `js/app.js` as an empty module-structured file with section comments for each module
  - Associate all form `<label>` elements with their inputs; add `aria-describedby` hooks on error span elements; add `aria-label` on the chart canvas
  - _Requirements: Constraint 4.1, Constraint 4.2, 1.1, 5.4_

- [x] 2. Implement `Validator` module
  - [x] 2.1 Write `Validator.validate(name, amount, category)` in `js/app.js`
    - Trim `name` and reject empty/whitespace-only strings with message "Item name is required."
    - Parse `amount` and reject non-finite or non-positive values with appropriate messages
    - Reject `category` not in `["Food", "Transport", "Fun"]` with message "Please select a category."
    - Return `{ valid, errors }` object
    - _Requirements: 1.3, 1.4_


- [x] 3. Implement `StorageService` module
  - [x] 3.1 Write `StorageService.loadTransactions()`, `saveTransactions()`, `loadSpendingLimit()`, `saveSpendingLimit()` in `js/app.js`
    - Use keys `"ebv_transactions"` and `"ebv_spending_limit"`
    - `loadTransactions`: JSON.parse with try/catch; on error log `console.warn` and return `[]`
    - `loadSpendingLimit`: parse to float; return `null` if absent or unparseable
    - _Requirements: Constraint 2.1, Constraint 2.2, 8.4_


- [x] 4. Implement `TransactionService` module
  - [x] 4.1 Write `TransactionService.add()` and `TransactionService.remove()` in `js/app.js`
    - `add`: returns new array with transaction appended (no mutation)
    - `remove`: returns new array with the given `id` filtered out (no mutation)
    - _Requirements: 1.2, 3.2_

  - [x] 4.2 Write `TransactionService.computeTotal()` in `js/app.js`
    - Sum all `amount` values; return `0` for empty array
    - _Requirements: 4.1, 4.2, 4.3_


- [x] 5. Implement `TransactionService.groupByCategory()` and `TransactionService.sort()`
  - [x] 5.1 Write `TransactionService.groupByCategory()` in `js/app.js`
    - Return `{ Food: number, Transport: number, Fun: number }` summing amounts per category
    - Zero totals included in the returned object (filtering to non-zero happens in `ChartManager`)
    - _Requirements: 5.1, 5.2_

  - [x] 5.4 Write `TransactionService.sort()` in `js/app.js`
    - Implement `amount_asc`, `amount_desc`, `category_asc` with timestamp tiebreaking
    - Default (no sort) returns copy sorted by timestamp ascending
    - Must return a new array without mutating the input
    - _Requirements: 7.1, 7.2_


- [x] 6. Implement `TransactionService.groupByMonth()`
  - [x] 6.1 Write `TransactionService.groupByMonth()` in `js/app.js`
    - Key format: `"YYYY-MM"`; label format: `"Month YYYY"` (e.g., "July 2026")
    - Each group: `{ label, total, items }` — no empty groups emitted
    - _Requirements: 6.1, 6.2, 6.4_


- [ ] 7. Checkpoint — Ensure all pure-logic tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Implement `BalanceDisplay` module
  - [x] 8.1 Write `BalanceDisplay.render(total, spendingLimit)` in `js/app.js`
    - Format total to 2 decimal places; update the DOM element text
    - Add `exceeded` CSS class when `total > spendingLimit` and `spendingLimit` is not null; remove otherwise
    - _Requirements: 4.1, 8.2, 8.3, 8.5_


- [x] 9. Implement `TransactionListView` module
  - [x] 9.1 Write `TransactionListView.render(transactions, onDelete)` in `js/app.js`
    - Clear and rebuild the list container; render item name, amount (2 dp), category per row
    - Attach delete button per row with `aria-label="Delete [item name]"`; call `window.confirm()` before `onDelete(id)`
    - _Requirements: 2.1, 3.1, 3.2_


- [x] 10. Implement `ChartManager` module
  - [ ] 10.1 Write `ChartManager.init(canvasElement)` and `ChartManager.update(categoryTotals)` in `js/app.js`
    - Create Chart.js pie chart instance on `init`; guard against absent `window.Chart` with fallback `<p>` message
    - Filter `categoryTotals` to non-zero entries before passing to Chart.js; call `chart.update()` after data swap
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 11. Implement `MonthlySummaryView` module
  - [ ] 11.1 Write `MonthlySummaryView.render(monthlyGroups)` in `js/app.js`
    - Iterate groups and render month label, total, and item list; skip months with no transactions
    - Toggle visibility of the Monthly_Summary container via a button in `index.html`
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 12. Implement `App` coordinator and wire everything together
  - [ ] 12.1 Write `App.init()` in `js/app.js`
    - Bind `submit` handler on Input_Form: validate → build transaction → StorageService.saveTransactions → render; reset form on success; show inline errors on failure
    - Bind `change` handler on sort control: update `currentSort` → render
    - Bind `input` handler on Spending_Limit input: save to StorageService → render
    - Bind `click` handler on Monthly_Summary toggle button
    - Call first `render()` at end of `init()`
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 7.2, 7.3, 8.1, 8.4_

  - [x] 12.2 Write `App.render()` in `js/app.js`
    - Load transactions and spending limit from StorageService
    - Apply `TransactionService.sort(transactions, currentSort)` before passing to `TransactionListView`
    - Call `BalanceDisplay.render`, `TransactionListView.render`, `ChartManager.update`, and (if visible) `MonthlySummaryView.render`
    - _Requirements: 2.1, 2.3, 3.3, 4.1, 4.2, 5.1, 5.2, 7.3, 8.2_

  - [x] 12.3 Add `DOMContentLoaded` listener at the bottom of `js/app.js` to call `App.init()`
    - _Requirements: 2.3_

- [x] 13. Apply CSS styling in `css/style.css`
  - Style Balance_Display; define `.exceeded` rule (e.g., red/warning background + contrasting text)
  - Style Input_Form layout, inline error spans (hidden by default, visible when populated)
  - Style Transaction_List container with fixed height and `overflow-y: scroll`
  - Style Monthly_Summary panel and toggle button
  - Responsive layout: usable on narrow viewports
  - _Requirements: 2.2, 4.1, 8.2_

- [ ] 14. Final checkpoint — Ensure all tests pass and the page renders correctly
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests use **fast-check** and validate the 12 universal correctness properties from the design
- Unit tests validate specific examples and edge cases
- Because the app uses `window.localStorage` and `window.confirm`, tests mock those globals using a jsdom environment (Vitest + jsdom recommended)

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1"] },
    { "id": 1, "tasks": ["2.2", "2.3", "2.4", "3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3", "4.1", "4.2"] },
    { "id": 3, "tasks": ["4.3", "4.4", "4.5", "5.1"] },
    { "id": 4, "tasks": ["5.2", "5.3", "5.4", "6.1"] },
    { "id": 5, "tasks": ["5.5", "5.6", "5.7", "6.2", "6.3", "8.1"] },
    { "id": 6, "tasks": ["8.2", "8.3", "9.1", "10.1", "11.1"] },
    { "id": 7, "tasks": ["9.2", "12.1", "12.2"] },
    { "id": 8, "tasks": ["12.3"] }
  ]
}
```
