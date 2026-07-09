/**
 * Tests for the MonthlySummaryView module — Task 11.1
 * Unit tests (Vitest)
 *
 * MonthlySummaryView.render() is a DOM updater. We install a minimal jsdom-like
 * DOM stub on globalThis before each test so the module can call
 * document.getElementById() and document.createElement() without a real browser.
 */

const { describe, it, expect, beforeEach, afterEach } = require("vitest");
const { MonthlySummaryView } = require("../js/app.js");

// ---------------------------------------------------------------------------
// Minimal DOM stub helpers
// ---------------------------------------------------------------------------

function createFakeContainerElement() {
  const children = [];
  return {
    _html: "",
    children,
    get innerHTML() {
      return this._html;
    },
    set innerHTML(value) {
      this._html = value;
      if (value === "") {
        children.length = 0;
      }
    },
    appendChild(node) {
      children.push(node);
    },
  };
}

function createFakeElement(tag) {
  const children = [];
  const attributes = {};

  return {
    tagName: tag.toUpperCase(),
    textContent: "",
    className: "",
    children,
    appendChild(node) {
      children.push(node);
    },
    setAttribute(name, value) {
      attributes[name] = value;
    },
    getAttribute(name) {
      return attributes[name] || null;
    },
  };
}

let fakeContainer;
let createdElements;

beforeEach(() => {
  fakeContainer = createFakeContainerElement();
  createdElements = [];

  globalThis.document = {
    getElementById(id) {
      return id === "monthly-summary-container" ? fakeContainer : null;
    },
    createElement(tag) {
      const el = createFakeElement(tag);
      createdElements.push(el);
      return el;
    },
  };
});

afterEach(() => {
  delete globalThis.document;
  createdElements = [];
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

function makeGroup(overrides = {}) {
  return {
    label: "July 2026",
    total: 10.0,
    items: [makeTransaction()],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Unit Tests
// ---------------------------------------------------------------------------

describe("MonthlySummaryView.render — unit tests", () => {
  it("shows placeholder when monthlyGroups is empty", () => {
    MonthlySummaryView.render({});
    expect(fakeContainer.children).toHaveLength(1);
    const placeholder = fakeContainer.children[0];
    expect(placeholder.className).toBe("monthly-summary-empty");
    expect(placeholder.textContent).toBe("No transactions to display.");
  });

  it("renders a single month group with label and total", () => {
    const groups = {
      "2026-07": makeGroup({ label: "July 2026", total: 15.5, items: [makeTransaction()] }),
    };

    MonthlySummaryView.render(groups);

    expect(fakeContainer.children).toHaveLength(1);
    const groupEl = fakeContainer.children[0];
    expect(groupEl.className).toBe("month-group");

    // First child: h3 label
    const labelEl = groupEl.children[0];
    expect(labelEl.tagName).toBe("H3");
    expect(labelEl.className).toBe("month-label");
    expect(labelEl.textContent).toBe("July 2026");

    // Second child: p total
    const totalEl = groupEl.children[1];
    expect(totalEl.tagName).toBe("P");
    expect(totalEl.className).toBe("month-total");
    expect(totalEl.textContent).toBe("Total: $15.50");
  });

  it("formats month total to exactly 2 decimal places", () => {
    const groups = {
      "2026-07": makeGroup({ label: "July 2026", total: 7, items: [makeTransaction()] }),
    };

    MonthlySummaryView.render(groups);

    const groupEl = fakeContainer.children[0];
    const totalEl = groupEl.children[1];
    expect(totalEl.textContent).toBe("Total: $7.00");
  });

  it("renders transaction items with name, amount, and category", () => {
    const tx = makeTransaction({ name: "Bus Ticket", amount: 2.5, category: "Transport" });
    const groups = {
      "2026-07": makeGroup({ label: "July 2026", total: 2.5, items: [tx] }),
    };

    MonthlySummaryView.render(groups);

    const groupEl = fakeContainer.children[0];
    const itemListEl = groupEl.children[2]; // third child: ul
    expect(itemListEl.tagName).toBe("UL");
    expect(itemListEl.className).toBe("month-item-list");
    expect(itemListEl.children).toHaveLength(1);

    const itemEl = itemListEl.children[0];
    expect(itemEl.className).toBe("month-item");
    expect(itemEl.children).toHaveLength(3);

    const nameSpan = itemEl.children[0];
    expect(nameSpan.className).toBe("month-item-name");
    expect(nameSpan.textContent).toBe("Bus Ticket");

    const amountSpan = itemEl.children[1];
    expect(amountSpan.className).toBe("month-item-amount");
    expect(amountSpan.textContent).toBe("$2.50");

    const categorySpan = itemEl.children[2];
    expect(categorySpan.className).toBe("month-item-category");
    expect(categorySpan.textContent).toBe("Transport");
  });

  it("renders multiple transaction items within a single month", () => {
    const items = [
      makeTransaction({ id: "a", name: "Coffee", amount: 3.5, category: "Food" }),
      makeTransaction({ id: "b", name: "Bus", amount: 2.5, category: "Transport" }),
      makeTransaction({ id: "c", name: "Movie", amount: 12.0, category: "Fun" }),
    ];
    const groups = {
      "2026-07": makeGroup({ label: "July 2026", total: 18.0, items }),
    };

    MonthlySummaryView.render(groups);

    const groupEl = fakeContainer.children[0];
    const itemListEl = groupEl.children[2];
    expect(itemListEl.children).toHaveLength(3);

    const names = itemListEl.children.map((item) => item.children[0].textContent);
    expect(names).toEqual(["Coffee", "Bus", "Movie"]);
  });

  it("renders multiple month groups", () => {
    const groups = {
      "2026-06": makeGroup({ label: "June 2026", total: 20.0, items: [makeTransaction({ id: "a" })] }),
      "2026-07": makeGroup({ label: "July 2026", total: 30.0, items: [makeTransaction({ id: "b" })] }),
    };

    MonthlySummaryView.render(groups);

    expect(fakeContainer.children).toHaveLength(2);
    expect(fakeContainer.children[0].children[0].textContent).toBe("June 2026");
    expect(fakeContainer.children[1].children[0].textContent).toBe("July 2026");
  });

  it("skips groups with no items (defensive behavior)", () => {
    const groups = {
      "2026-06": makeGroup({ label: "June 2026", total: 0, items: [] }),
      "2026-07": makeGroup({ label: "July 2026", total: 10.0, items: [makeTransaction()] }),
    };

    MonthlySummaryView.render(groups);

    // Only the July group with items should be rendered
    expect(fakeContainer.children).toHaveLength(1);
    expect(fakeContainer.children[0].children[0].textContent).toBe("July 2026");
  });

  it("clears previous content before re-rendering", () => {
    const groups1 = {
      "2026-06": makeGroup({ label: "June 2026", total: 5.0, items: [makeTransaction()] }),
    };
    const groups2 = {
      "2026-07": makeGroup({ label: "July 2026", total: 10.0, items: [makeTransaction()] }),
      "2026-08": makeGroup({ label: "August 2026", total: 15.0, items: [makeTransaction()] }),
    };

    MonthlySummaryView.render(groups1);
    expect(fakeContainer.children).toHaveLength(1);

    MonthlySummaryView.render(groups2);
    expect(fakeContainer.children).toHaveLength(2);
  });

  it("does nothing when monthly-summary-container element is not found", () => {
    globalThis.document = {
      getElementById() { return null; },
      createElement: globalThis.document.createElement,
    };

    // Should not throw
    expect(() => {
      MonthlySummaryView.render({ "2026-07": makeGroup() });
    }).not.toThrow();
  });

  it("shows placeholder when re-rendered with empty groups after having content", () => {
    const groups = {
      "2026-07": makeGroup({ label: "July 2026", total: 5.0, items: [makeTransaction()] }),
    };

    MonthlySummaryView.render(groups);
    expect(fakeContainer.children).toHaveLength(1);

    MonthlySummaryView.render({});
    expect(fakeContainer.children).toHaveLength(1);
    expect(fakeContainer.children[0].className).toBe("monthly-summary-empty");
  });
});
