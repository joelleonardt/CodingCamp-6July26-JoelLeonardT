/**
 * Tests for the Validator module — Task 2.1
 * Unit tests + Property-based tests (fast-check + Vitest)
 */

const { describe, it, expect } = require("vitest");
const fc = require("fast-check");
const { Validator } = require("../js/app.js");

// ---------------------------------------------------------------------------
// Unit Tests
// ---------------------------------------------------------------------------

describe("Validator.validate — unit tests", () => {
  // --- name field ---
  it("rejects empty name", () => {
    const result = Validator.validate("", "10", "Food");
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe("Item name is required.");
  });

  it("rejects whitespace-only name", () => {
    const result = Validator.validate("   ", "10", "Food");
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe("Item name is required.");
  });

  it("accepts a non-empty name", () => {
    const result = Validator.validate("Coffee", "10", "Food");
    expect(result.errors.name).toBeUndefined();
  });

  // --- amount field ---
  it("rejects empty amount", () => {
    const result = Validator.validate("Coffee", "", "Food");
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBe("Amount is required.");
  });

  it("rejects amount of zero", () => {
    const result = Validator.validate("Coffee", "0", "Food");
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBe("Amount must be a positive number.");
  });

  it("rejects negative amount", () => {
    const result = Validator.validate("Coffee", "-5", "Food");
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBe("Amount must be a positive number.");
  });

  it("rejects non-numeric amount string", () => {
    const result = Validator.validate("Coffee", "abc", "Food");
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBe("Amount must be a positive number.");
  });

  it("accepts a positive amount", () => {
    const result = Validator.validate("Coffee", "4.50", "Food");
    expect(result.errors.amount).toBeUndefined();
  });

  // --- category field ---
  it("rejects empty category string", () => {
    const result = Validator.validate("Coffee", "10", "");
    expect(result.valid).toBe(false);
    expect(result.errors.category).toBe("Please select a category.");
  });

  it("rejects an invalid category", () => {
    const result = Validator.validate("Coffee", "10", "Entertainment");
    expect(result.valid).toBe(false);
    expect(result.errors.category).toBe("Please select a category.");
  });

  it('accepts "Food"', () => {
    const result = Validator.validate("Rice", "3", "Food");
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('accepts "Transport"', () => {
    const result = Validator.validate("Bus", "1.50", "Transport");
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('accepts "Fun"', () => {
    const result = Validator.validate("Movie", "12", "Fun");
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  // --- multiple errors ---
  it("reports errors for all invalid fields simultaneously", () => {
    const result = Validator.validate("", "0", "");
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBeDefined();
    expect(result.errors.amount).toBeDefined();
    expect(result.errors.category).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Property-Based Tests
// ---------------------------------------------------------------------------

describe("Validator.validate — property-based tests", () => {
  // Feature: expense-budget-visualizer, Property 2: For any string composed
  // entirely of whitespace characters, Validator.validate() SHALL return
  // valid: false with an error on the name field.
  it("Property 2 — whitespace-only names are always rejected", () => {
    fc.assert(
      fc.property(
        // Generate strings of at least 1 whitespace character
        fc.stringOf(fc.constantFrom(" ", "\t", "\n", "\r", "\f", "\v"), {
          minLength: 1,
          maxLength: 50,
        }),
        (whitespaceOnlyName) => {
          const result = Validator.validate(whitespaceOnlyName, "10", "Food");
          expect(result.valid).toBe(false);
          expect(typeof result.errors.name).toBe("string");
          expect(result.errors.name.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 200 }
    );
  });

  // Feature: expense-budget-visualizer, Property 3: For any numeric value that
  // is zero or negative, Validator.validate() SHALL return valid: false with an
  // error on the amount field.
  it("Property 3 — zero or negative amounts are always rejected", () => {
    fc.assert(
      fc.property(
        // Generate zero or negative numbers, convert to string as a form field would
        fc.oneof(
          fc.constant(0),
          fc.double({ max: 0, noNaN: true, noDefaultInfinity: true })
        ),
        (nonPositiveAmount) => {
          const result = Validator.validate(
            "Test Item",
            String(nonPositiveAmount),
            "Food"
          );
          expect(result.valid).toBe(false);
          expect(typeof result.errors.amount).toBe("string");
          expect(result.errors.amount.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 200 }
    );
  });
});
