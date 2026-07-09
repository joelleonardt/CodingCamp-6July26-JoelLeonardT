// =============================================================================
// Expense & Budget Visualizer — js/app.js
// Single JavaScript file for the entire application (Constraint 4.2).
//
// Architecture: read-from-store → compute → render cycle.
// All state mutations go through App.render() which rebuilds the UI from
// LocalStorage as the single source of truth.
// =============================================================================

"use strict";

// =============================================================================
// Module: Validator
// Responsible for validating Input_Form fields before any transaction is
// created. Returns { valid: boolean, errors: { name?, amount?, category? } }.
// =============================================================================
const Validator = {
  /**
   * Validate the three Input_Form fields.
   *
   * @param {string} name      - Raw value from the Item Name text input.
   * @param {string} amount    - Raw value from the Amount numeric input.
   * @param {string} category  - Raw value from the Category select.
   * @returns {{ valid: boolean, errors: { name?: string, amount?: string, category?: string } }}
   */
  validate(name, amount, category) {
    const errors = {};

    // --- name validation ---
    if (typeof name !== "string" || name.trim() === "") {
      errors.name = "Item name is required.";
    }

    // --- amount validation ---
    const trimmedAmount = typeof amount === "string" ? amount.trim() : "";
    if (trimmedAmount === "") {
      errors.amount = "Amount is required.";
    } else {
      const parsed = Number(trimmedAmount);
      if (!isFinite(parsed) || parsed <= 0) {
        errors.amount = "Amount must be a positive number.";
      }
    }

    // --- category validation ---
    const VALID_CATEGORIES = ["Food", "Transport", "Fun"];
    if (!VALID_CATEGORIES.includes(category)) {
      errors.category = "Please select a category.";
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
    };
  },
};

// =============================================================================
// Module: StorageService
// Thin wrapper around window.localStorage. Centralises storage keys and JSON
// serialisation/deserialisation.
//
// Keys used:
//   "ebv_transactions"   → JSON array of Transaction objects
//   "ebv_spending_limit" → numeric string, or absent / null
// =============================================================================
const StorageService = {
  /**
   * Load the persisted transaction array from LocalStorage.
   * Returns an empty array on missing key or JSON parse failure.
   *
   * @returns {Transaction[]}
   */
  loadTransactions() {
    try {
      const raw = window.localStorage.getItem("ebv_transactions");
      if (raw === null) return [];
      return JSON.parse(raw);
    } catch (err) {
      console.warn("StorageService.loadTransactions: failed to parse stored data, resetting.", err);
      return [];
    }
  },

  /**
   * Persist the transaction array to LocalStorage as JSON.
   *
   * @param {Transaction[]} transactions
   */
  saveTransactions(transactions) {
    window.localStorage.setItem("ebv_transactions", JSON.stringify(transactions));
  },

  /**
   * Load the spending limit from LocalStorage.
   * Returns null if the key is absent or the value cannot be parsed as a
   * finite positive float.
   *
   * @returns {number|null}
   */
  loadSpendingLimit() {
    const raw = window.localStorage.getItem("ebv_spending_limit");
    if (raw === null || raw.trim() === "") return null;
    const parsed = parseFloat(raw);
    if (!isFinite(parsed)) return null;
    return parsed;
  },

  /**
   * Persist the spending limit to LocalStorage.
   * Passing null removes the key so loadSpendingLimit() returns null on reload.
   *
   * @param {number|null} limit
   */
  saveSpendingLimit(limit) {
    if (limit === null || limit === undefined) {
      window.localStorage.removeItem("ebv_spending_limit");
    } else {
      window.localStorage.setItem("ebv_spending_limit", String(limit));
    }
  },
};

// =============================================================================
// Module: TransactionService
// Pure-logic module operating on in-memory transaction arrays. Never touches
// the DOM or LocalStorage.
//
// Methods to implement:
//   add(transactions, newTransaction)     → Transaction[]
//   remove(transactions, id)              → Transaction[]
//   computeTotal(transactions)            → number
//   groupByCategory(transactions)         → { Food, Transport, Fun }
//   groupByMonth(transactions)            → { [YYYY-MM]: { label, total, items } }
//   sort(transactions, option)            → Transaction[]
//
// Sort options: "amount_asc" | "amount_desc" | "category_asc" | "default"
// Tiebreaker for all named sorts: timestamp ascending.
// Delete buttons (added dynamically) will use aria-label="Delete [item name]"
// =============================================================================
const TransactionService = {
  /**
   * Return a new array with newTransaction appended. Does not mutate the input.
   *
   * @param {Transaction[]} transactions - Existing transaction array.
   * @param {Transaction} newTransaction - Transaction to append.
   * @returns {Transaction[]}
   */
  add(transactions, newTransaction) {
    return [...transactions, newTransaction];
  },

  /**
   * Return a new array with the transaction matching `id` removed.
   * Does not mutate the input.
   *
   * @param {Transaction[]} transactions - Existing transaction array.
   * @param {string} id - ID of the transaction to remove.
   * @returns {Transaction[]}
   */
  remove(transactions, id) {
    return transactions.filter((t) => t.id !== id);
  },

  /**
   * Sum all transaction amounts. Returns 0 for an empty array.
   *
   * @param {Transaction[]} transactions
   * @returns {number}
   */
  computeTotal(transactions) {
    return transactions.reduce((sum, t) => sum + t.amount, 0);
  },

  /**
   * Return the total amount spent per category.
   * All three categories are always present in the result; zero totals are
   * included here — ChartManager filters them out before passing to Chart.js.
   *
   * @param {Transaction[]} transactions
   * @returns {{ Food: number, Transport: number, Fun: number }}
   */
  groupByCategory(transactions) {
    const totals = { Food: 0, Transport: 0, Fun: 0 };
    for (const t of transactions) {
      if (Object.prototype.hasOwnProperty.call(totals, t.category)) {
        totals[t.category] += t.amount;
      }
    }
    return totals;
  },

  /**
   * Group transactions by calendar month. Returns a plain object keyed by
   * "YYYY-MM" strings. Each value contains a human-readable label, the total
   * amount for that month, and the array of transactions in that month.
   *
   * Months with no transactions are never included in the result.
   *
   * @param {Transaction[]} transactions
   * @returns {{ [monthKey: string]: { label: string, total: number, items: Transaction[] } }}
   */
  groupByMonth(transactions) {
    const groups = {};
    for (const t of transactions) {
      const date = new Date(t.timestamp);
      const year = date.getFullYear();
      // getMonth() is 0-based; pad to two digits for the key
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const key = `${year}-${month}`;

      if (!groups[key]) {
        const label = date.toLocaleString("en-US", { month: "long" }) + " " + year;
        groups[key] = { label, total: 0, items: [] };
      }

      groups[key].total += t.amount;
      groups[key].items.push(t);
    }
    return groups;
  },

  /**
   * Return a sorted copy of the transaction array. Never mutates the input.
   *
   * Sort options:
   *   "amount_asc"   — amount ascending;  ties by timestamp ascending
   *   "amount_desc"  — amount descending; ties by timestamp ascending
   *   "category_asc" — category A–Z;      ties by timestamp ascending
   *   default        — timestamp ascending (insertion order)
   *
   * @param {Transaction[]} transactions
   * @param {string} [option="default"]
   * @returns {Transaction[]}
   */
  sort(transactions, option = "default") {
    const copy = [...transactions];

    switch (option) {
      case "amount_asc":
        copy.sort((a, b) => a.amount - b.amount || a.timestamp - b.timestamp);
        break;
      case "amount_desc":
        copy.sort((a, b) => b.amount - a.amount || a.timestamp - b.timestamp);
        break;
      case "category_asc":
        copy.sort((a, b) =>
          a.category.localeCompare(b.category) || a.timestamp - b.timestamp
        );
        break;
      default:
        // Insertion order by timestamp ascending
        copy.sort((a, b) => a.timestamp - b.timestamp);
        break;
    }

    return copy;
  },
};

// =============================================================================
// Module: ChartManager
// Manages the Chart.js pie chart instance. Wraps creation and update so the
// rest of the app never calls the Chart.js API directly.
//
// Methods:
//   init(canvasElement)      → void  (creates Chart instance)
//   update(categoryTotals)   → void  (swaps data & calls chart.update())
//
// Guard: if window.Chart is undefined, render a fallback <p> message.
// Only categories with non-zero totals are passed to Chart.js.
// =============================================================================
const ChartManager = (() => {
  // Colour palette keyed by category name (Requirement 5.1, design context)
  const CATEGORY_COLORS = {
    Food: "#FF6384",
    Transport: "#36A2EB",
    Fun: "#FFCE56",
  };

  // Holds the Chart.js instance once init() has been called
  let _chart = null;

  return {
    /**
     * Create the Chart.js pie chart on the provided canvas element.
     * If window.Chart is not available (CDN blocked / offline), insert a
     * fallback <p> message and log a warning instead of throwing.
     *
     * @param {HTMLCanvasElement} canvasElement
     */
    init(canvasElement) {
      if (!canvasElement) return;

      // Guard: Chart.js CDN unavailable
      if (typeof window === "undefined" || typeof window.Chart === "undefined") {
        console.warn("ChartManager.init: window.Chart is not defined. Chart.js CDN may be blocked or unavailable.");
        const container = canvasElement.parentElement;
        if (container) {
          const fallback = document.createElement("p");
          fallback.className = "chart-unavailable";
          fallback.textContent = "Chart unavailable — please check your network connection.";
          container.replaceChild(fallback, canvasElement);
        }
        return;
      }

      _chart = new window.Chart(canvasElement, {
        type: "pie",
        data: {
          labels: [],
          datasets: [
            {
              data: [],
              backgroundColor: [],
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              position: "bottom",
            },
          },
        },
      });
    },

    /**
     * Update the pie chart with new category totals.
     * Filters out categories whose total is zero before passing to Chart.js
     * (Requirement 5.3). After updating the data, calls chart.update() to
     * trigger a re-render.
     *
     * @param {{ Food: number, Transport: number, Fun: number }} categoryTotals
     */
    update(categoryTotals) {
      if (!_chart) return;

      // Filter to only non-zero entries (Req 5.3)
      const nonZeroEntries = Object.entries(categoryTotals).filter(
        ([, total]) => total > 0
      );

      const labels = nonZeroEntries.map(([category]) => category);
      const data = nonZeroEntries.map(([, total]) => total);
      const backgroundColor = labels.map(
        (category) => CATEGORY_COLORS[category] || "#CCCCCC"
      );

      _chart.data.labels = labels;
      _chart.data.datasets[0].data = data;
      _chart.data.datasets[0].backgroundColor = backgroundColor;

      _chart.update();
    },
  };
})();

// =============================================================================
// Module: BalanceDisplay
// DOM updater for the balance section at the top of the page.
//
// Methods to implement:
//   render(total, spendingLimit) → void
//     - Format total to 2 decimal places
//     - Toggle "exceeded" CSS class when total > spendingLimit (and limit set)
// =============================================================================
const BalanceDisplay = {
  /**
   * Update the balance display element and toggle the exceeded CSS class.
   *
   * @param {number} total           - Sum of all transaction amounts.
   * @param {number|null} spendingLimit - User-defined limit, or null if unset.
   */
  render(total, spendingLimit) {
    const el = document.getElementById("balance-amount");
    if (!el) return;

    // Format to exactly 2 decimal places
    el.textContent = `$${total.toFixed(2)}`;

    // Apply / remove the "exceeded" class:
    // exceeded IFF spendingLimit is non-null AND total strictly exceeds it
    if (spendingLimit !== null && total > spendingLimit) {
      el.classList.add("exceeded");
    } else {
      el.classList.remove("exceeded");
    }
  },
};

// =============================================================================
// Module: TransactionListView
// DOM updater for the scrollable transaction list.
//
// Methods to implement:
//   render(transactions, onDelete) → void
//     - Clear and rebuild the list container on each call
//     - Render item name, amount (2 dp), category per row
//     - Attach delete button per row; aria-label="Delete [item name]"
//     - Call window.confirm() before invoking onDelete(id)
// =============================================================================
const TransactionListView = {
  /**
   * Clear and re-render the full transaction list.
   *
   * Each row shows the item name, formatted amount (2 dp), and category.
   * A delete button is appended to each row; clicking it calls window.confirm()
   * for user confirmation before invoking onDelete(transaction.id).
   *
   * @param {Transaction[]} transactions - Sorted array of transactions to display.
   * @param {function(string): void} onDelete - Callback invoked with the transaction id to delete.
   */
  render(transactions, onDelete) {
    const list = document.getElementById("transaction-list");
    if (!list) return;

    // Clear existing content
    list.innerHTML = "";

    if (transactions.length === 0) {
      const empty = document.createElement("li");
      empty.className = "transaction-empty";
      empty.textContent = "No transactions yet.";
      list.appendChild(empty);
      return;
    }

    for (const transaction of transactions) {
      const item = document.createElement("li");
      item.className = "transaction-item";
      item.dataset.id = transaction.id;

      // Name
      const nameSpan = document.createElement("span");
      nameSpan.className = "transaction-name";
      nameSpan.textContent = transaction.name;

      // Amount — formatted to 2 decimal places
      const amountSpan = document.createElement("span");
      amountSpan.className = "transaction-amount";
      amountSpan.textContent = `$${transaction.amount.toFixed(2)}`;

      // Category
      const categorySpan = document.createElement("span");
      categorySpan.className = "transaction-category";
      categorySpan.textContent = transaction.category;

      // Delete button
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn-delete";
      deleteBtn.textContent = "Delete";
      deleteBtn.setAttribute("aria-label", `Delete ${transaction.name}`);
      deleteBtn.addEventListener("click", () => {
        const confirmed = window.confirm(
          `Are you sure you want to delete "${transaction.name}"?`
        );
        if (confirmed) {
          onDelete(transaction.id);
        }
      });

      item.appendChild(nameSpan);
      item.appendChild(amountSpan);
      item.appendChild(categorySpan);
      item.appendChild(deleteBtn);
      list.appendChild(item);
    }
  },
};

// =============================================================================
// Module: MonthlySummaryView
// DOM updater for the monthly summary panel.
//
// Methods:
//   render(monthlyGroups) → void
//     - Clears and rebuilds the monthly-summary-container on each call
//     - Iterates over monthlyGroups entries and renders month label, total,
//       and an item list (name, amount, category) for each group
//     - Skips groups with no items (defensive; groupByMonth never emits them)
//
// Toggle visibility:
//   The #monthly-summary-toggle button in index.html shows/hides the
//   #monthly-summary-container. The click handler is bound in App.init().
// =============================================================================
const MonthlySummaryView = {
  /**
   * Clear and re-render the monthly summary container.
   *
   * Each month group is rendered as:
   *   <div class="month-group">
   *     <h3 class="month-label">July 2026</h3>
   *     <p class="month-total">Total: $nn.nn</p>
   *     <ul class="month-item-list">
   *       <li class="month-item">
   *         <span class="month-item-name">…</span>
   *         <span class="month-item-amount">$nn.nn</span>
   *         <span class="month-item-category">…</span>
   *       </li>
   *       …
   *     </ul>
   *   </div>
   *
   * If monthlyGroups is empty (no transactions at all), a placeholder message
   * is shown instead.
   *
   * @param {{ [monthKey: string]: { label: string, total: number, items: Transaction[] } }} monthlyGroups
   */
  render(monthlyGroups) {
    const container = document.getElementById("monthly-summary-container");
    if (!container) return;

    // Clear previous content
    container.innerHTML = "";

    const entries = Object.entries(monthlyGroups);

    // Nothing to show
    if (entries.length === 0) {
      const empty = document.createElement("p");
      empty.className = "monthly-summary-empty";
      empty.textContent = "No transactions to display.";
      container.appendChild(empty);
      return;
    }

    for (const [, group] of entries) {
      // Defensive: skip groups with no items (groupByMonth never emits them,
      // but guard in case the caller passes unexpected data).
      if (!group.items || group.items.length === 0) continue;

      // Month group wrapper
      const groupEl = document.createElement("div");
      groupEl.className = "month-group";

      // Month label — e.g. "July 2026"
      const labelEl = document.createElement("h3");
      labelEl.className = "month-label";
      labelEl.textContent = group.label;

      // Month total — formatted to 2 decimal places
      const totalEl = document.createElement("p");
      totalEl.className = "month-total";
      totalEl.textContent = `Total: $${group.total.toFixed(2)}`;

      // Item list
      const itemListEl = document.createElement("ul");
      itemListEl.className = "month-item-list";

      for (const transaction of group.items) {
        const itemEl = document.createElement("li");
        itemEl.className = "month-item";

        const nameSpan = document.createElement("span");
        nameSpan.className = "month-item-name";
        nameSpan.textContent = transaction.name;

        const amountSpan = document.createElement("span");
        amountSpan.className = "month-item-amount";
        amountSpan.textContent = `$${transaction.amount.toFixed(2)}`;

        const categorySpan = document.createElement("span");
        categorySpan.className = "month-item-category";
        categorySpan.textContent = transaction.category;

        itemEl.appendChild(nameSpan);
        itemEl.appendChild(amountSpan);
        itemEl.appendChild(categorySpan);
        itemListEl.appendChild(itemEl);
      }

      groupEl.appendChild(labelEl);
      groupEl.appendChild(totalEl);
      groupEl.appendChild(itemListEl);
      container.appendChild(groupEl);
    }
  },
};

// =============================================================================
// Module: App (main coordinator)
// Instantiated once on DOMContentLoaded. Owns all event listeners and the
// top-level render() method.
//
// Methods to implement:
//   init()   → void  (bind all event listeners, call first render())
//   render() → void  (read LocalStorage, compute, re-render all components)
//
// State:
//   let currentSort = "default"; // persisted in memory only, not LocalStorage
//   let isMonthlySummaryVisible = false;
// =============================================================================
const App = (() => {
  let currentSort = "default";
  let isMonthlySummaryVisible = false;

  return {
    init() {
      // 1. Initialize the chart with the canvas element
      const canvas = document.getElementById("spending-chart");
      ChartManager.init(canvas);

      // 2. Restore spending limit input value from storage
      const storedLimit = StorageService.loadSpendingLimit();
      const spendingLimitInput = document.getElementById("spending-limit");
      if (spendingLimitInput && storedLimit !== null) {
        spendingLimitInput.value = storedLimit;
      }

      // 3. Restore sort control value
      const sortControl = document.getElementById("sort-control");
      if (sortControl) {
        sortControl.value = currentSort;
      }

      // 4. Bind submit handler on Input_Form
      const form = document.getElementById("input-form");
      if (form) {
        form.addEventListener("submit", (e) => {
          e.preventDefault();

          const nameVal = document.getElementById("item-name").value;
          const amountVal = document.getElementById("amount").value;
          const categoryVal = document.getElementById("category").value;

          const result = Validator.validate(nameVal, amountVal, categoryVal);

          if (!result.valid) {
            // Show inline errors
            document.getElementById("item-name-error").textContent = result.errors.name || "";
            document.getElementById("amount-error").textContent = result.errors.amount || "";
            document.getElementById("category-error").textContent = result.errors.category || "";
            return;
          }

          // Clear error spans
          document.getElementById("item-name-error").textContent = "";
          document.getElementById("amount-error").textContent = "";
          document.getElementById("category-error").textContent = "";

          // Build the new transaction
          const id = (typeof crypto !== "undefined" && crypto.randomUUID)
            ? crypto.randomUUID()
            : Date.now().toString();

          const newTransaction = {
            id,
            name: nameVal.trim(),
            amount: parseFloat(amountVal),
            category: categoryVal,
            timestamp: Date.now(),
          };

          // Save and render
          const transactions = StorageService.loadTransactions();
          StorageService.saveTransactions(TransactionService.add(transactions, newTransaction));
          form.reset();
          this.render();
        });
      }

      // 5. Bind change handler on sort control
      if (sortControl) {
        sortControl.addEventListener("change", (e) => {
          currentSort = e.target.value;
          this.render();
        });
      }

      // 6. Bind input handler on spending limit
      if (spendingLimitInput) {
        spendingLimitInput.addEventListener("input", (e) => {
          const parsed = parseFloat(e.target.value);
          if (e.target.value.trim() !== "" && isFinite(parsed) && parsed > 0) {
            StorageService.saveSpendingLimit(parsed);
          } else {
            StorageService.saveSpendingLimit(null);
          }
          this.render();
        });
      }

      // 7. Bind click handler on Monthly Summary toggle
      const toggleBtn = document.getElementById("monthly-summary-toggle");
      const summaryContainer = document.getElementById("monthly-summary-container");
      if (toggleBtn && summaryContainer) {
        toggleBtn.addEventListener("click", () => {
          isMonthlySummaryVisible = !isMonthlySummaryVisible;

          if (isMonthlySummaryVisible) {
            toggleBtn.textContent = "Hide Monthly Summary";
            toggleBtn.setAttribute("aria-expanded", "true");
            summaryContainer.removeAttribute("hidden");
            MonthlySummaryView.render(
              TransactionService.groupByMonth(StorageService.loadTransactions())
            );
          } else {
            toggleBtn.textContent = "Show Monthly Summary";
            toggleBtn.setAttribute("aria-expanded", "false");
            summaryContainer.setAttribute("hidden", "");
          }
        });
      }

      // 8. Initial render
      this.render();
    },

    render() {
      // 1. Load data from storage
      const transactions = StorageService.loadTransactions();
      const spendingLimit = StorageService.loadSpendingLimit();

      // 2. Sort transactions
      const sorted = TransactionService.sort(transactions, currentSort);

      // 3. Update balance display
      BalanceDisplay.render(TransactionService.computeTotal(transactions), spendingLimit);

      // 4. Update transaction list with delete callback
      TransactionListView.render(sorted, (id) => {
        const current = StorageService.loadTransactions();
        StorageService.saveTransactions(TransactionService.remove(current, id));
        this.render();
      });

      // 5. Update chart
      ChartManager.update(TransactionService.groupByCategory(transactions));

      // 6. Update monthly summary if visible
      if (isMonthlySummaryVisible) {
        MonthlySummaryView.render(TransactionService.groupByMonth(transactions));
      }
    },
  };
})();

// =============================================================================
// Entry point
// =============================================================================
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    App.init();
  });
}

// =============================================================================
// Module exports (Node / Vitest environment only)
// =============================================================================
if (typeof module !== "undefined") {
  module.exports = {
    Validator,
    StorageService,
    TransactionService,
    ChartManager,
    BalanceDisplay,
    TransactionListView,
    MonthlySummaryView,
    App,
  };
}
