/**
 * Tests for the StorageService module — Task 3.1
 * Unit tests + Property-based tests (fast-check + Vitest)
 *
 * The vitest environment is "node", so window.localStorage is not available.
 * We install a lightweight in-memory localStorage mock on globalThis before
 * each test and clean it up afterwards.
 */

const { describe, it, expect, beforeEach, afterEach } = require("vitest");
const fc = require("fast-check");
const { StorageService } = require("../js/app.js");

// ---------------------------------------------------------------------------
// In-memory localStorage mock
// ---------------------------------------------------------------------------

function createLocalStorageMock() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

beforeEach(() => {
  globalThis.window = { localStorage: createLocalStorageMock() };
});

afterEach(() => {
  delete globalThis.window;
});

// ---------------------------------------------------------------------------
// Unit Tests — loadTransactions / saveTransactions
// ---------------------------------------------------------------------------

describe("StorageService — loadTransactions / saveTransactions", () => {
  it("returns [] when key is absent", () => {
    expect(StorageService.loadTransactions()).toEqual([]);
  });

  it("returns [] and warns when stored value is corrupt JSON", () => {
    window.localStorage.setItem("ebv_transactions", "not valid json {{");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = StorageService.loadTransactions();
    expect(result).toEqual([]);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("round-trips a non-empty transaction array", () => {
    const transactions = [
      { id: "1", name: "Coffee", amount: 3.5, category: "Food", timestamp: 1000 },
      { id: "2", name: "Bus", amount: 1.25, category: "Transport", timestamp: 2000 },
    ];
    StorageService.saveTransactions(transactions);
    expect(StorageService.loadTransactions()).toEqual(transactions);
  });

  it("round-trips an empty transaction array", () => {
    StorageService.saveTransactions([]);
    expect(StorageService.loadTransactions()).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Unit Tests — loadSpendingLimit / saveSpendingLimit
// ---------------------------------------------------------------------------

describe("StorageService — loadSpendingLimit / saveSpendingLimit", () => {
  it("returns null when key is absent", () => {
    expect(StorageService.loadSpendingLimit()).toBeNull();
  });

  it("returns null when stored value is empty string", () => {
    window.localStorage.setItem("ebv_spending_limit", "");
    expect(StorageService.loadSpendingLimit()).toBeNull();
  });

  it("returns null when stored value is non-numeric", () => {
    window.localStorage.setItem("ebv_spending_limit", "not-a-number");
    expect(StorageService.loadSpendingLimit()).toBeNull();
  });

  it("returns null when stored value is NaN", () => {
    window.localStorage.setItem("ebv_spending_limit", "NaN");
    expect(StorageService.loadSpendingLimit()).toBeNull();
  });

  it("round-trips a positive integer limit", () => {
    StorageService.saveSpendingLimit(100);
    expect(StorageService.loadSpendingLimit()).toBe(100);
  });

  it("round-trips a positive float limit", () => {
    StorageService.saveSpendingLimit(49.99);
    expect(StorageService.loadSpendingLimit()).toBeCloseTo(49.99);
  });

  it("removes the key when null is saved", () => {
    StorageService.saveSpendingLimit(50);
    StorageService.saveSpendingLimit(null);
    expect(StorageService.loadSpendingLimit()).toBeNull();
    // key should be gone
    expect(window.localStorage.getItem("ebv_spending_limit")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Property-Based Tests
// ---------------------------------------------------------------------------

describe("StorageService — property-based tests", () => {
  // Feature: expense-budget-visualizer, Property 11: For any positive numeric
  // spending limit value, StorageService.saveSpendingLimit(x) followed by
  // StorageService.loadSpendingLimit() SHALL return a number numerically equal
  // to x.
  //
  // Validates: Requirements 8.4
  it("Property 11 — spending limit serialization round-trip", () => {
    fc.assert(
      fc.property(
        fc.double({ min: Number.MIN_VALUE, max: 1e12, noNaN: true, noDefaultInfinity: true }),
        (limit) => {
          // Reset storage before each iteration
          window.localStorage.clear();
          StorageService.saveSpendingLimit(limit);
          const loaded = StorageService.loadSpendingLimit();
          expect(loaded).toBeCloseTo(limit, 10);
        }
      ),
      { numRuns: 200 }
    );
  });
});
