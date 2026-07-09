/**
 * Tests for the BalanceDisplay module — Task 8.1
 * Unit tests + Property-based tests (fast-check + Vitest)
 *
 * BalanceDisplay.render() is a DOM updater. We install a minimal jsdom-like
 * DOM stub on globalThis before each test so the module can call
 * document.getElementById() without a real browser.
 */

const { describe, it, expect, beforeEach, afterEach } = require("vitest");
const fc = require("fast-check");
const { BalanceDisplay } = require("../js/app.js");

// ---------------------------------------------------------------------------
// Minimal DOM stub
// Creates a fake element with classList and textContent so we can test
// BalanceDisplay.render() in the Node/Vitest environment.
// ---------------------------------------------------------------------------

function createFakeElement() {
  const classes = new Set();
  return {
    textContent: "",
    classList: {
      add(cls) { classes.add(cls); },
      remove(cls) { classes.delete(cls); },
      contains(cls) { return classes.has(cls); },
    },
  };
}

let fakeEl;

beforeEach(() => {
  fakeEl = createFakeElement();
  globalThis.document = {
    getElementById(id) {
      return id === "balance-amount" ? fakeEl : null;
    },
  };
});

afterEach(() => {
  delete globalThis.document;
});

// ---------------------------------------------------------------------------
// Unit Tests
// ---------------------------------------------------------------------------

describe("BalanceDisplay.render — unit tests", () => {
  it("formats an integer total to 2 decimal places", () => {
    BalanceDisplay.render(10, null);
    expect(fakeEl.textContent).toBe("$10.00");
  });

  it("formats a float total to exactly 2 decimal places", () => {
    BalanceDisplay.render(4.5, null);
    expect(fakeEl.textContent).toBe("$4.50");
  });

  it("formats zero to $0.00", () => {
    BalanceDisplay.render(0, null);
    expect(fakeEl.textContent).toBe("$0.00");
  });

  it("does NOT add 'exceeded' class when spendingLimit is null", () => {
    BalanceDisplay.render(999, null);
    expect(fakeEl.classList.contains("exceeded")).toBe(false);
  });

  it("adds 'exceeded' class when total strictly exceeds the limit", () => {
    BalanceDisplay.render(101, 100);
    expect(fakeEl.classList.contains("exceeded")).toBe(true);
  });

  it("does NOT add 'exceeded' class when total equals the limit", () => {
    BalanceDisplay.render(100, 100);
    expect(fakeEl.classList.contains("exceeded")).toBe(false);
  });

  it("does NOT add 'exceeded' class when total is below the limit", () => {
    BalanceDisplay.render(50, 100);
    expect(fakeEl.classList.contains("exceeded")).toBe(false);
  });

  it("removes 'exceeded' class when total drops to at or below the limit", () => {
    // First call: exceeded
    BalanceDisplay.render(101, 100);
    expect(fakeEl.classList.contains("exceeded")).toBe(true);
    // Second call: no longer exceeded
    BalanceDisplay.render(100, 100);
    expect(fakeEl.classList.contains("exceeded")).toBe(false);
  });

  it("removes 'exceeded' class when limit is cleared (set to null)", () => {
    BalanceDisplay.render(200, 100);
    expect(fakeEl.classList.contains("exceeded")).toBe(true);
    BalanceDisplay.render(200, null);
    expect(fakeEl.classList.contains("exceeded")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Property-Based Tests
// ---------------------------------------------------------------------------

describe("BalanceDisplay.render — property-based tests", () => {
  // Feature: expense-budget-visualizer, Property 12: Exceeded-limit highlight biconditional
  //
  // For any total amount and any spending limit (including null),
  // BalanceDisplay.render() SHALL apply the "exceeded" CSS class if and only if
  // the spending limit is set (non-null) AND the total strictly exceeds the limit.
  // When the limit is null, the class SHALL never be applied regardless of the total.
  //
  // Validates: Requirements 8.2, 8.3, 8.5
  it("Property 12 — exceeded class applied iff spendingLimit is non-null AND total > spendingLimit", () => {
    // Generate totals: any finite non-negative number
    const totalArb = fc.double({ min: 0, max: 1e9, noNaN: true, noDefaultInfinity: true });

    // Generate spending limits: either null (no limit) or a positive finite number
    const spendingLimitArb = fc.oneof(
      fc.constant(null),
      fc.double({ min: 0.01, max: 1e9, noNaN: true, noDefaultInfinity: true })
    );

    fc.assert(
      fc.property(totalArb, spendingLimitArb, (total, spendingLimit) => {
        // Reset the element state before each iteration
        fakeEl = createFakeElement();
        globalThis.document = {
          getElementById(id) {
            return id === "balance-amount" ? fakeEl : null;
          },
        };

        BalanceDisplay.render(total, spendingLimit);

        const hasExceeded = fakeEl.classList.contains("exceeded");
        const shouldExceed = spendingLimit !== null && total > spendingLimit;

        // Biconditional: class is present iff shouldExceed
        expect(hasExceeded).toBe(shouldExceed);
      }),
      { numRuns: 500 }
    );
  });
});
