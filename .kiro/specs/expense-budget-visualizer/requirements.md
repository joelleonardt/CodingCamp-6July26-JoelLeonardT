# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application built with HTML, CSS, and Vanilla JavaScript. It allows users to track personal expenses by adding transactions with a name, amount, and category, then visualizing spending distribution through a pie chart. All data is persisted in the browser's LocalStorage — no backend or account required. The app is designed to run as a standalone web page or browser extension, with a clean and minimal interface.

## Glossary

- **App**: The Expense & Budget Visualizer web application.
- **Transaction**: A single expense record consisting of a name, an amount, and a category.
- **Category**: One of three predefined classification labels for a transaction: Food, Transport, or Fun.
- **Transaction_List**: The scrollable UI component that displays all recorded transactions.
- **Input_Form**: The UI form used to enter and submit a new transaction.
- **Balance_Display**: The UI component at the top of the page that shows the current total of all transaction amounts.
- **Chart**: The pie chart component that visualizes spending distribution by category.
- **Monthly_Summary**: The UI view that aggregates transactions by calendar month.
- **Spending_Limit**: A user-defined numeric threshold above which a category's total spending is visually highlighted.
- **LocalStorage**: The browser's built-in client-side key-value storage API.
- **Validator**: The logic module responsible for validating Input_Form fields before submission.

---

## Requirements

### Requirement 1: Add a Transaction

**User Story:** As a user, I want to fill in a form and submit a transaction, so that I can record an expense.

#### Acceptance Criteria

1. THE Input_Form SHALL contain three fields: Item Name (text), Amount (numeric), and Category (select with options Food, Transport, Fun).
2. WHEN the user submits the Input_Form with all fields filled and Amount greater than zero, THE App SHALL add the transaction to the Transaction_List and persist it to LocalStorage.
3. WHEN the user submits the Input_Form, THE Validator SHALL check that Item Name is not empty, Amount is a positive number, and Category is selected.
4. IF the Validator detects that any required field is empty or Amount is not a positive number, THEN THE Validator SHALL display an inline error message indicating which field is invalid and SHALL NOT add the transaction.
5. WHEN a transaction is successfully added, THE Input_Form SHALL reset all fields to their default empty state.

---

### Requirement 2: View Transaction List

**User Story:** As a user, I want to see all my recorded transactions in a scrollable list, so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all persisted transactions, each showing the Item Name, Amount, and Category.
2. WHILE the number of transactions exceeds the visible area, THE Transaction_List SHALL remain scrollable without affecting the rest of the page layout.
3. THE Transaction_List SHALL load and render all transactions from LocalStorage on page load.

---

### Requirement 3: Delete a Transaction

**User Story:** As a user, I want to delete a transaction from the list, so that I can correct mistakes or remove outdated entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL display a delete control for each transaction entry.
2. WHEN the user activates the delete control for a transaction, THE App SHALL remove that transaction from the Transaction_List and from LocalStorage.
3. WHEN a transaction is deleted, THE Balance_Display and THE Chart SHALL update automatically to reflect the removal.

---

### Requirement 4: Display Total Balance

**User Story:** As a user, I want to see the total of all my expenses at the top of the page, so that I always know how much I have spent in total.

#### Acceptance Criteria

1. THE Balance_Display SHALL be positioned at the top of the page and SHALL show the sum of all transaction amounts.
2. WHEN a transaction is added or deleted, THE Balance_Display SHALL update its displayed value without requiring a page reload.
3. WHEN no transactions exist, THE Balance_Display SHALL display a value of zero.

---

### Requirement 5: Visualize Spending by Category

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand how my money is distributed.

#### Acceptance Criteria

1. THE Chart SHALL render a pie chart that shows each Category's proportion of total spending.
2. WHEN a transaction is added or deleted, THE Chart SHALL update automatically to reflect the current spending distribution.
3. WHEN all transaction amounts for a category are zero, THE Chart SHALL exclude that category from the displayed segments.
4. THE Chart SHALL use a charting library (such as Chart.js) loaded via CDN, with no build step required.

---

### Requirement 6: Monthly Summary View

**User Story:** As a user, I want to view a summary of my spending grouped by calendar month, so that I can track my budget over time.

#### Acceptance Criteria

1. THE Monthly_Summary SHALL group and display transactions by their calendar month and year (e.g., "July 2026").
2. THE Monthly_Summary SHALL display the total spending amount for each month.
3. WHEN the user navigates to the Monthly_Summary view, THE App SHALL render it using only transactions already persisted in LocalStorage.
4. WHEN no transactions exist for a given month, THE Monthly_Summary SHALL not display an entry for that month.

---

### Requirement 7: Sort Transactions

**User Story:** As a user, I want to sort the transaction list by amount or category, so that I can quickly find the entries I am looking for.

#### Acceptance Criteria

1. THE Transaction_List SHALL provide a sort control that allows the user to choose between sorting by Amount (ascending or descending) and sorting by Category (alphabetical).
2. WHEN the user selects a sort option, THE Transaction_List SHALL reorder the displayed transactions according to the selected option without modifying the data in LocalStorage.
3. WHEN a new transaction is added while a sort option is active, THE Transaction_List SHALL apply the active sort option to the updated list before rendering.

---

### Requirement 8: Spending Limit Highlight

**User Story:** As a user, I want to set a spending limit and see a visual highlight when my total spending exceeds it, so that I stay aware of my budget.

#### Acceptance Criteria

1. THE App SHALL provide an input control that allows the user to set a numeric Spending_Limit.
2. WHEN the sum of all transaction amounts exceeds the Spending_Limit, THE Balance_Display SHALL apply a distinct visual highlight (e.g., red background or warning color) to indicate the limit has been exceeded.
3. WHEN the sum of all transaction amounts is less than or equal to the Spending_Limit, THE Balance_Display SHALL display without the exceeded-limit highlight.
4. THE App SHALL persist the Spending_Limit value to LocalStorage so that it is restored on page reload.
5. IF the user clears or removes the Spending_Limit value, THEN THE App SHALL disable the exceeded-limit highlight.

---

## Technical Constraints

### Constraint 1: Technology Stack

1. THE App SHALL be implemented using only HTML, CSS, and Vanilla JavaScript with no frontend frameworks.
2. THE App SHALL require no backend server and SHALL function entirely in the browser.

### Constraint 2: Data Storage

1. THE App SHALL use the browser LocalStorage API as the sole data persistence mechanism.
2. THE App SHALL store all transaction data and the Spending_Limit client-side only, with no network requests for data persistence.

### Constraint 3: Browser Compatibility

1. THE App SHALL be compatible with modern versions of Chrome, Firefox, Edge, and Safari.
2. THE App SHALL function correctly as a standalone web page opened from the file system or served via a local server.

### Constraint 4: File Structure

1. THE App SHALL contain exactly one CSS file located inside the `css/` directory.
2. THE App SHALL contain exactly one JavaScript file located inside the `js/` directory.
3. THE App code SHALL follow consistent indentation and naming conventions to maintain readability.
