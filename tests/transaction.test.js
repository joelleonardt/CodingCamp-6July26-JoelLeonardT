/**
 * Tests for the TransactionService module — Tasks 4.1 and 4.2
 * Unit tests + Property-based tests (fast-check + Vitest)
 */

const { describe, it, expect } = require("vitest");
const fc = require("fast-check");
const { TransactionService } = require("../js/app.js");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal valid transaction. Merges overrides on top. */
function makeTransaction(overrides = {}) {
  return {
    id: "id-1",
    name: "Coffee",
    amount: 3.5,
    category: "Food",
    timestamp: 1000,
    ...overrides,
  };
}

// fast-check arbitrary for a single valid transaction
const transactionArb = fc
  .tuple(
    fc.uuid(),                                    // id
    fc.string({ minLength: 1 }).map((s) => s.trim()).filter((s) => s.length > 0), // name
    fc.double({ min: 0.01, max: 1e6, noNaN: true, noDefaultInfinity: true }),     // amount
    fc.constantFrom("Food", "Transport", "Fun"),  // category
    fc.integer({ min: 0, max: 1e13 })             // timestamp
  )
  .map(([id, name, amount, category, timestamp]) => ({
    id,
    name,
    amount,
    category,
    timestamp,
  }));

// arbitrary for a non-empty array of transactions (unique IDs)
const nonEmptyTransactionListArb = fc
  .array(transactionArb, { minLength: 1, maxLength: 20 })
  .map((list) => {
    // Make IDs unique to avoid accidental collisions
    return list.map((t, i) => ({ ...t, id: `${t.id}-${i}` }));
  });

// ---------------------------------------------------------------------------
// Unit Tests — TransactionService.add()
// ---------------------------------------------------------------------------

describe("TransactionService.add — unit tests", () => {
  it("appends a transaction to an empty array", () => {
    const tx = makeTransaction({ id: "a" });
    const result = TransactionService.add([], tx);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(tx);
  });

  it("appends a transaction to a non-empty array", () => {
    const existing = makeTransaction({ id: "a" });
    const newTx = makeTransaction({ id: "b", name: "Bus", amount: 1.5, category: "Transport" });
    const result = TransactionService.add([existing], newTx);
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual(newTx);
  });

  it("does not mutate the original array", () => {
    const original = [makeTransaction({ id: "a" })];
    const snapshot = [...original];
    TransactionService.add(original, makeTransaction({ id: "b" }));
    expect(original).toEqual(snapshot);
  });

  it("preserves existing transaction order", () => {
    const a = makeTransaction({ id: "a", timestamp: 100 });
    const b = makeTransaction({ id: "b", timestamp: 200 });
    const c = makeTransaction({ id: "c", timestamp: 300 });
    const result = TransactionService.add([a, b], c);
    expect(result.map((t) => t.id)).toEqual(["a", "b", "c"]);
  });
});

// ---------------------------------------------------------------------------
// Unit Tests — TransactionService.remove()
// ---------------------------------------------------------------------------

describe("TransactionService.remove — unit tests", () => {
  it("removes the transaction with the matching id", () => {
    const a = makeTransaction({ id: "a" });
    const b = makeTransaction({ id: "b" });
    const result = TransactionService.remove([a, b], "a");
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("b");
  });

  it("returns empty array when removing the only item", () => {
    const tx = makeTransaction({ id: "solo" });
    expect(TransactionService.remove([tx], "solo")).toEqual([]);
  });

  it("returns the same-length array when id is not found", () => {
    const list = [makeTransaction({ id: "a" }), makeTransaction({ id: "b" })];
    const result = TransactionService.remove(list, "nonexistent");
    expect(result).toHaveLength(2);
  });

  it("does not mutate the original array", () => {
    const original = [makeTransaction({ id: "a" }), makeTransaction({ id: "b" })];
    const snapshot = original.map((t) => ({ ...t }));
    TransactionService.remove(original, "a");
    expect(original).toEqual(snapshot);
  });
});

// ---------------------------------------------------------------------------
// Unit Tests — TransactionService.computeTotal()
// ---------------------------------------------------------------------------

describe("TransactionService.computeTotal — unit tests", () => {
  it("returns 0 for an empty array", () => {
    expect(TransactionService.computeTotal([])).toBe(0);
  });

  it("returns the amount for a single transaction", () => {
    expect(TransactionService.computeTotal([makeTransaction({ amount: 5 })])).toBe(5);
  });

  it("sums multiple transaction amounts", () => {
    const list = [
      makeTransaction({ id: "a", amount: 10 }),
      makeTransaction({ id: "b", amount: 3.5 }),
      makeTransaction({ id: "c", amount: 1.25 }),
    ];
    expect(TransactionService.computeTotal(list)).toBeCloseTo(14.75);
  });
});

// ---------------------------------------------------------------------------
// Property-Based Tests
// ---------------------------------------------------------------------------

describe("TransactionService — property-based tests", () => {
  // Feature: expense-budget-visualizer, Property 4: Balance invariant —
  // For any list of transactions (including empty), computeTotal() SHALL
  // return the arithmetic sum of all amounts. Empty list returns 0.
  //
  // Validates: Requirements 4.1, 4.2, 4.3
  it("Property 4 — balance invariant: computeTotal equals arithmetic sum of amounts", () => {
    fc.assert(
      fc.property(
        fc.array(transactionArb, { minLength: 0, maxLength: 30 }),
        (transactions) => {
          const expected = transactions.reduce((sum, t) => sum + t.amount, 0);
          const actual = TransactionService.computeTotal(transactions);
          expect(actual).toBeCloseTo(expected, 10);
        }
      ),
      { numRuns: 200 }
    );
  });

  // Feature: expense-budget-visualizer, Property 5: Delete produces correct
  // residual state — For any non-empty list and any transaction in it,
  // remove() SHALL produce a list that (a) does not contain the removed id,
  // (b) has length exactly one less, (c) has computeTotal equal to original
  // total minus deleted amount.
  //
  // Validates: Requirements 3.2, 3.3, 4.2
  it("Property 5 — delete produces correct residual state", () => {
    fc.assert(
      fc.property(
        nonEmptyTransactionListArb,
        fc.nat(),
        (transactions, indexSeed) => {
          const idx = indexSeed % transactions.length;
          const target = transactions[idx];
          const originalTotal = TransactionService.computeTotal(transactions);

          const result = TransactionService.remove(transactions, target.id);

          // (a) does not contain the removed id
          expect(result.some((t) => t.id === target.id)).toBe(false);

          // (b) length exactly one less
          expect(result).toHaveLength(transactions.length - 1);

          // (c) computeTotal equals original total minus deleted amount
          const residualTotal = TransactionService.computeTotal(result);
          expect(residualTotal).toBeCloseTo(originalTotal - target.amount, 10);
        }
      ),
      { numRuns: 200 }
    );
  });
});

// ---------------------------------------------------------------------------
// Unit Tests — TransactionService.groupByCategory()
// ---------------------------------------------------------------------------

describe("TransactionService.groupByCategory — unit tests", () => {
  it("returns zeroes for all categories on an empty list", () => {
    expect(TransactionService.groupByCategory([])).toEqual({
      Food: 0,
      Transport: 0,
      Fun: 0,
    });
  });

  it("sums amounts correctly for each category", () => {
    const list = [
      makeTransaction({ id: "a", category: "Food",      amount: 10 }),
      makeTransaction({ id: "b", category: "Food",      amount: 5 }),
      makeTransaction({ id: "c", category: "Transport", amount: 3 }),
      makeTransaction({ id: "d", category: "Fun",       amount: 7 }),
    ];
    const result = TransactionService.groupByCategory(list);
    expect(result.Food).toBeCloseTo(15);
    expect(result.Transport).toBeCloseTo(3);
    expect(result.Fun).toBeCloseTo(7);
  });

  it("leaves categories with no transactions at zero", () => {
    const list = [makeTransaction({ id: "a", category: "Food", amount: 9 })];
    const result = TransactionService.groupByCategory(list);
    expect(result.Transport).toBe(0);
    expect(result.Fun).toBe(0);
  });

  it("always returns all three category keys", () => {
    const result = TransactionService.groupByCategory([]);
    expect(Object.keys(result).sort()).toEqual(["Food", "Fun", "Transport"]);
  });
});

// ---------------------------------------------------------------------------
// Unit Tests — TransactionService.sort()
// ---------------------------------------------------------------------------

describe("TransactionService.sort — unit tests", () => {
  const a = makeTransaction({ id: "a", amount: 5,  category: "Transport", timestamp: 100 });
  const b = makeTransaction({ id: "b", amount: 10, category: "Food",      timestamp: 200 });
  const c = makeTransaction({ id: "c", amount: 3,  category: "Fun",       timestamp: 300 });
  const list = [a, b, c];

  it("amount_asc: orders by amount ascending", () => {
    const result = TransactionService.sort(list, "amount_asc");
    expect(result.map((t) => t.id)).toEqual(["c", "a", "b"]);
  });

  it("amount_desc: orders by amount descending", () => {
    const result = TransactionService.sort(list, "amount_desc");
    expect(result.map((t) => t.id)).toEqual(["b", "a", "c"]);
  });

  it("category_asc: orders by category A–Z (Food < Fun < Transport)", () => {
    const result = TransactionService.sort(list, "category_asc");
    expect(result.map((t) => t.id)).toEqual(["b", "c", "a"]); // Food, Fun, Transport
  });

  it("default: orders by timestamp ascending", () => {
    const shuffled = [c, a, b];
    const result = TransactionService.sort(shuffled, "default");
    expect(result.map((t) => t.id)).toEqual(["a", "b", "c"]);
  });

  it("default with no option arg also orders by timestamp", () => {
    const shuffled = [c, b, a];
    const result = TransactionService.sort(shuffled);
    expect(result.map((t) => t.id)).toEqual(["a", "b", "c"]);
  });

  it("amount_asc: breaks ties by timestamp ascending", () => {
    const x = makeTransaction({ id: "x", amount: 5, timestamp: 300 });
    const y = makeTransaction({ id: "y", amount: 5, timestamp: 100 });
    const z = makeTransaction({ id: "z", amount: 5, timestamp: 200 });
    const result = TransactionService.sort([x, y, z], "amount_asc");
    expect(result.map((t) => t.id)).toEqual(["y", "z", "x"]);
  });

  it("category_asc: breaks ties by timestamp ascending", () => {
    const p = makeTransaction({ id: "p", category: "Food", timestamp: 200 });
    const q = makeTransaction({ id: "q", category: "Food", timestamp: 100 });
    const result = TransactionService.sort([p, q], "category_asc");
    expect(result.map((t) => t.id)).toEqual(["q", "p"]);
  });

  it("does not mutate the original array", () => {
    const original = [...list];
    TransactionService.sort(list, "amount_asc");
    expect(list).toEqual(original);
  });
});

// ---------------------------------------------------------------------------
// Property-Based Tests — Properties 6, 7, 8, 9
// ---------------------------------------------------------------------------

describe("TransactionService — groupByCategory & sort property tests", () => {
  const CATEGORIES = ["Food", "Transport", "Fun"];

  // Feature: expense-budget-visualizer, Property 6: Category totals partition
  // the overall total — the sum of all per-category totals SHALL equal
  // computeTotal() on the same list.
  //
  // Validates: Requirements 5.1, 5.2
  it("Property 6 — category totals sum to computeTotal()", () => {
    fc.assert(
      fc.property(
        fc.array(transactionArb, { minLength: 0, maxLength: 30 }),
        (transactions) => {
          const totals = TransactionService.groupByCategory(transactions);
          const categorySum = totals.Food + totals.Transport + totals.Fun;
          const overall = TransactionService.computeTotal(transactions);
          expect(categorySum).toBeCloseTo(overall, 10);
        }
      ),
      { numRuns: 200 }
    );
  });

  // Feature: expense-budget-visualizer, Property 7: Empty categories are zero
  // in the returned object. Categories with no transactions SHALL have a zero
  // total (ChartManager is responsible for filtering non-zero before Chart.js).
  //
  // Validates: Requirements 5.3
  it("Property 7 — categories with no transactions are zero", () => {
    fc.assert(
      fc.property(
        fc.array(transactionArb, { minLength: 0, maxLength: 30 }),
        (transactions) => {
          const totals = TransactionService.groupByCategory(transactions);
          for (const cat of CATEGORIES) {
            const hasTransactions = transactions.some((t) => t.category === cat);
            if (!hasTransactions) {
              expect(totals[cat]).toBe(0);
            }
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  // Feature: expense-budget-visualizer, Property 8: sort() produces a valid
  // total order with timestamp tiebreaking for all named sort options.
  //
  // Validates: Requirements 7.1, 7.2
  it("Property 8 — sort() satisfies ordering constraint for every adjacent pair", () => {
    const sortOptionArb = fc.constantFrom("amount_asc", "amount_desc", "category_asc");
    fc.assert(
      fc.property(
        fc.array(transactionArb, { minLength: 0, maxLength: 30 }),
        sortOptionArb,
        (transactions, option) => {
          const sorted = TransactionService.sort(transactions, option);
          for (let i = 0; i < sorted.length - 1; i++) {
            const cur = sorted[i];
            const nxt = sorted[i + 1];
            if (option === "amount_asc") {
              if (cur.amount === nxt.amount) {
                expect(cur.timestamp).toBeLessThanOrEqual(nxt.timestamp);
              } else {
                expect(cur.amount).toBeLessThanOrEqual(nxt.amount);
              }
            } else if (option === "amount_desc") {
              if (cur.amount === nxt.amount) {
                expect(cur.timestamp).toBeLessThanOrEqual(nxt.timestamp);
              } else {
                expect(cur.amount).toBeGreaterThanOrEqual(nxt.amount);
              }
            } else if (option === "category_asc") {
              const cmp = cur.category.localeCompare(nxt.category);
              if (cmp === 0) {
                expect(cur.timestamp).toBeLessThanOrEqual(nxt.timestamp);
              } else {
                expect(cmp).toBeLessThanOrEqual(0);
              }
            }
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  // Feature: expense-budget-visualizer, Property 9: sort() returns a new
  // array and SHALL NOT modify the original array.
  //
  // Validates: Requirements 7.2
  it("Property 9 — sort() does not mutate the original array", () => {
    const sortOptionArb = fc.constantFrom(
      "amount_asc", "amount_desc", "category_asc", "default"
    );
    fc.assert(
      fc.property(
        fc.array(transactionArb, { minLength: 0, maxLength: 30 }),
        sortOptionArb,
        (transactions, option) => {
          const snapshot = transactions.map((t) => ({ ...t }));
          const result = TransactionService.sort(transactions, option);

          // Returns a new array (not the same reference)
          expect(result).not.toBe(transactions);

          // Original array is unchanged in length and contents
          expect(transactions).toHaveLength(snapshot.length);
          for (let i = 0; i < snapshot.length; i++) {
            expect(transactions[i]).toEqual(snapshot[i]);
          }
        }
      ),
      { numRuns: 200 }
    );
  });
});

// ---------------------------------------------------------------------------
// Unit Tests — TransactionService.groupByMonth()
// ---------------------------------------------------------------------------

describe("TransactionService.groupByMonth — unit tests", () => {
  it("returns an empty object for an empty transaction list", () => {
    expect(TransactionService.groupByMonth([])).toEqual({});
  });

  it("groups a single transaction into the correct YYYY-MM key", () => {
    // 2026-07-06 00:00:00 UTC → July 2026 in en-US locale
    const tx = makeTransaction({ id: "a", amount: 10, timestamp: new Date("2026-07-06").getTime() });
    const result = TransactionService.groupByMonth([tx]);
    const key = Object.keys(result)[0];
    expect(key).toMatch(/^\d{4}-07$/);
    expect(result[key].total).toBeCloseTo(10);
    expect(result[key].items).toHaveLength(1);
    expect(result[key].label).toMatch(/July 2026/);
  });

  it("places two transactions in the same month into the same group", () => {
    const t1 = makeTransaction({ id: "a", amount: 5,  timestamp: new Date("2026-07-01").getTime() });
    const t2 = makeTransaction({ id: "b", amount: 15, timestamp: new Date("2026-07-31").getTime() });
    const result = TransactionService.groupByMonth([t1, t2]);
    const keys = Object.keys(result);
    expect(keys).toHaveLength(1);
    expect(result[keys[0]].total).toBeCloseTo(20);
    expect(result[keys[0]].items).toHaveLength(2);
  });

  it("creates separate groups for transactions in different months", () => {
    const july = makeTransaction({ id: "a", amount: 5,  timestamp: new Date("2026-07-01").getTime() });
    const aug  = makeTransaction({ id: "b", amount: 10, timestamp: new Date("2026-08-01").getTime() });
    const result = TransactionService.groupByMonth([july, aug]);
    const keys = Object.keys(result).sort();
    expect(keys).toHaveLength(2);
    expect(keys[0]).toMatch(/-07$/);
    expect(keys[1]).toMatch(/-08$/);
  });

  it("creates separate groups for same month in different years", () => {
    const t2025 = makeTransaction({ id: "a", amount: 5,  timestamp: new Date("2025-07-01").getTime() });
    const t2026 = makeTransaction({ id: "b", amount: 10, timestamp: new Date("2026-07-01").getTime() });
    const result = TransactionService.groupByMonth([t2025, t2026]);
    const keys = Object.keys(result).sort();
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe("2025-07");
    expect(keys[1]).toBe("2026-07");
  });

  it("label format is 'Month YYYY' (e.g. 'July 2026')", () => {
    const tx = makeTransaction({ id: "a", timestamp: new Date("2026-07-15").getTime() });
    const result = TransactionService.groupByMonth([tx]);
    const label = Object.values(result)[0].label;
    expect(label).toBe("July 2026");
  });

  it("does not emit groups for months with no transactions", () => {
    // Only one transaction — only one group should appear
    const tx = makeTransaction({ id: "a", timestamp: new Date("2026-07-01").getTime() });
    const result = TransactionService.groupByMonth([tx]);
    expect(Object.keys(result)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Property-Based Tests — Property 10: Monthly grouping is a complete and
// disjoint partition
// ---------------------------------------------------------------------------

describe("TransactionService.groupByMonth — property tests", () => {
  // Feature: expense-budget-visualizer, Property 10: Monthly grouping is a
  // complete and disjoint partition — groupByMonth() SHALL place every
  // transaction in exactly one month group, no transaction shall appear in
  // more than one group, and the sum of all group totals SHALL equal
  // TransactionService.computeTotal().
  //
  // Validates: Requirements 6.1, 6.2, 6.4
  it("Property 10 — monthly groups form a complete, disjoint partition matching computeTotal()", () => {
    fc.assert(
      fc.property(
        fc.array(transactionArb, { minLength: 0, maxLength: 30 }),
        (transactions) => {
          const groups = TransactionService.groupByMonth(transactions);
          const overall = TransactionService.computeTotal(transactions);

          // Collect all items across all groups
          const allGroupedItems = Object.values(groups).flatMap((g) => g.items);

          // Every transaction appears in exactly one group
          expect(allGroupedItems).toHaveLength(transactions.length);

          // No transaction appears in more than one group (IDs are unique per
          // the arbitrary which appends "-{index}" to guarantee uniqueness)
          const seenIds = new Set(allGroupedItems.map((t) => t.id));
          expect(seenIds.size).toBe(transactions.length);

          // Sum of group totals equals computeTotal()
          const groupTotalSum = Object.values(groups).reduce((sum, g) => sum + g.total, 0);
          expect(groupTotalSum).toBeCloseTo(overall, 10);
        }
      ),
      { numRuns: 200 }
    );
  });
});
