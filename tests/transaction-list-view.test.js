/**
 * Tests for the TransactionListView module — Task 9.1
 * Unit tests (Vitest)
 *
 * TransactionListView.render() is a DOM updater. We install a minimal jsdom-like
 * DOM stub on globalThis before each test so the module can call
 * document.getElementById() without a real browser.
 */

const { describe, it, expect, beforeEach, afterEach, vi } = require("vitest");
const { TransactionListView } = require("../js/app.js");

// ---------------------------------------------------------------------------
// Minimal DOM stub
// Creates a fake <ul> element for transaction list rendering
// ---------------------------------------------------------------------------

function createFakeListElement() {
  const children = [];
  return {
    innerHTML: "",
    children,
    appendChild(node) {
      children.push(node);
    },
    get innerHTML() {
      return this._html || "";
    },
    set innerHTML(value) {
      this._html = value;
      if (value === "") {
        children.length = 0;
      }
    },
  };
}

function createFakeElement(tag) {
  const children = [];
  const attributes = {};
  const classList = new Set();
  const eventListeners = {};

  return {
    tagName: tag.toUpperCase(),
    textContent: "",
    className: "",
    dataset: {},
    type: "",
    children,
    attributes,
    appendChild(node) {
      children.push(node);
    },
    setAttribute(name, value) {
      attributes[name] = value;
    },
    getAttribute(name) {
      return attributes[name] || null;
    },
    addEventListener(event, handler) {
      if (!eventListeners[event]) {
        eventListeners[event] = [];
      }
      eventListeners[event].push(handler);
    },
    click() {
      if (eventListeners.click) {
        eventListeners.click.forEach((handler) => handler());
      }
    },
    classList: {
      add(cls) { classList.add(cls); },
      contains(cls) { return classList.has(cls); },
    },
  };
}

// Mock document.createElement to return our fake elements
let fakeListEl;
let createdElements = [];

beforeEach(() => {
  fakeListEl = createFakeListElement();
  createdElements = [];

  globalThis.document = {
    getElementById(id) {
      return id === "transaction-list" ? fakeListEl : null;
    },
    createElement(tag) {
      const el = createFakeElement(tag);
      createdElements.push(el);
      return el;
    },
  };

  // Mock window.confirm to return true by default
  globalThis.window = {
    confirm: vi.fn(() => true),
  };
});

afterEach(() => {
  delete globalThis.document;
  delete globalThis.window;
  createdElements = [];
});

// ---------------------------------------------------------------------------
// Helper to make test transactions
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

// ---------------------------------------------------------------------------
// Unit Tests
// ---------------------------------------------------------------------------

describe("TransactionListView.render — unit tests", () => {
  it("displays empty message when transaction list is empty", () => {
    TransactionListView.render([], vi.fn());
    expect(fakeListEl.children).toHaveLength(1);
    const emptyItem = fakeListEl.children[0];
    expect(emptyItem.className).toBe("transaction-empty");
    expect(emptyItem.textContent).toBe("No transactions yet.");
  });

  it("renders a single transaction with name, amount, and category", () => {
    const tx = makeTransaction({ id: "a", name: "Coffee", amount: 3.5, category: "Food" });
    TransactionListView.render([tx], vi.fn());

    expect(fakeListEl.children).toHaveLength(1);
    const item = fakeListEl.children[0];

    expect(item.className).toBe("transaction-item");
    expect(item.dataset.id).toBe("a");

    // Check children
    expect(item.children).toHaveLength(4); // name, amount, category, delete button

    const nameSpan = item.children[0];
    expect(nameSpan.className).toBe("transaction-name");
    expect(nameSpan.textContent).toBe("Coffee");

    const amountSpan = item.children[1];
    expect(amountSpan.className).toBe("transaction-amount");
    expect(amountSpan.textContent).toBe("$3.50");

    const categorySpan = item.children[2];
    expect(categorySpan.className).toBe("transaction-category");
    expect(categorySpan.textContent).toBe("Food");
  });

  it("formats amount to exactly 2 decimal places", () => {
    const tx1 = makeTransaction({ id: "a", name: "Item 1", amount: 10 });
    const tx2 = makeTransaction({ id: "b", name: "Item 2", amount: 4.5 });
    const tx3 = makeTransaction({ id: "c", name: "Item 3", amount: 7.123 });

    TransactionListView.render([tx1, tx2, tx3], vi.fn());

    const amountTexts = fakeListEl.children.map((item) => item.children[1].textContent);
    expect(amountTexts).toEqual(["$10.00", "$4.50", "$7.12"]);
  });

  it("renders delete button with correct aria-label", () => {
    const tx = makeTransaction({ id: "a", name: "Bus Ticket", amount: 2.5 });
    TransactionListView.render([tx], vi.fn());

    const item = fakeListEl.children[0];
    const deleteBtn = item.children[3];

    expect(deleteBtn.tagName).toBe("BUTTON");
    expect(deleteBtn.type).toBe("button");
    expect(deleteBtn.className).toBe("btn-delete");
    expect(deleteBtn.textContent).toBe("Delete");
    expect(deleteBtn.getAttribute("aria-label")).toBe("Delete Bus Ticket");
  });

  it("calls window.confirm() when delete button is clicked", () => {
    const tx = makeTransaction({ id: "a", name: "Coffee" });
    const onDelete = vi.fn();

    TransactionListView.render([tx], onDelete);

    const item = fakeListEl.children[0];
    const deleteBtn = item.children[3];

    deleteBtn.click();

    expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to delete "Coffee"?');
  });

  it("calls onDelete with transaction id when user confirms", () => {
    window.confirm.mockReturnValue(true);
    const tx = makeTransaction({ id: "a", name: "Coffee" });
    const onDelete = vi.fn();

    TransactionListView.render([tx], onDelete);

    const item = fakeListEl.children[0];
    const deleteBtn = item.children[3];

    deleteBtn.click();

    expect(onDelete).toHaveBeenCalledWith("a");
  });

  it("does NOT call onDelete when user cancels confirmation", () => {
    window.confirm.mockReturnValue(false);
    const tx = makeTransaction({ id: "a", name: "Coffee" });
    const onDelete = vi.fn();

    TransactionListView.render([tx], onDelete);

    const item = fakeListEl.children[0];
    const deleteBtn = item.children[3];

    deleteBtn.click();

    expect(onDelete).not.toHaveBeenCalled();
  });

  it("renders multiple transactions in order", () => {
    const transactions = [
      makeTransaction({ id: "a", name: "Coffee", amount: 3.5, category: "Food" }),
      makeTransaction({ id: "b", name: "Bus", amount: 2.5, category: "Transport" }),
      makeTransaction({ id: "c", name: "Movie", amount: 12.0, category: "Fun" }),
    ];

    TransactionListView.render(transactions, vi.fn());

    expect(fakeListEl.children).toHaveLength(3);

    const names = fakeListEl.children.map((item) => item.children[0].textContent);
    expect(names).toEqual(["Coffee", "Bus", "Movie"]);
  });

  it("clears previous content before rendering new list", () => {
    const tx1 = makeTransaction({ id: "a", name: "Item 1" });
    const tx2 = makeTransaction({ id: "b", name: "Item 2" });

    TransactionListView.render([tx1], vi.fn());
    expect(fakeListEl.children).toHaveLength(1);

    TransactionListView.render([tx1, tx2], vi.fn());
    expect(fakeListEl.children).toHaveLength(2);
  });

  it("clears list and shows empty message when all transactions are deleted", () => {
    const tx = makeTransaction({ id: "a", name: "Coffee" });

    TransactionListView.render([tx], vi.fn());
    expect(fakeListEl.children).toHaveLength(1);

    TransactionListView.render([], vi.fn());
    expect(fakeListEl.children).toHaveLength(1);
    expect(fakeListEl.children[0].className).toBe("transaction-empty");
  });

  it("does nothing when transaction-list element is not found", () => {
    // Replace the getElementById mock to return null
    globalThis.document = {
      getElementById() { return null; },
      createElement: globalThis.document.createElement,
    };

    // Should not throw
    expect(() => {
      TransactionListView.render([makeTransaction()], vi.fn());
    }).not.toThrow();
  });
});
