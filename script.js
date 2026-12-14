// MoneyMate - Income & Expense Tracker
// Transactions are stored in the browser using localStorage.

const STORAGE_KEY = "moneymate_transactions";
const THEME_KEY = "moneymate_theme";

const form = document.getElementById("transactionForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const transactionList = document.getElementById("transactionList");
const emptyState = document.getElementById("emptyState");
const formMessage = document.getElementById("formMessage");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEdit");
const searchInput = document.getElementById("searchInput");
const filterType = document.getElementById("filterType");

let transactions = loadTransactions();
let editingId = null;

function loadTransactions() {
  try {
    const savedData = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(savedData) ? savedData : [];
  } catch (error) {
    console.error("Could not read saved transactions:", error);
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2
  }).format(value);
}

function formatDate(dateString) {
  if (!dateString) return "";
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric"
  });
}

function updateSummary() {
  const income = transactions
    .filter(item => item.type === "income")
    .reduce((total, item) => total + item.amount, 0);

  const expenses = transactions
    .filter(item => item.type === "expense")
    .reduce((total, item) => total + item.amount, 0);

  const balance = income - expenses;

  document.getElementById("totalIncome").textContent = formatCurrency(income);
  document.getElementById("totalExpenses").textContent = formatCurrency(expenses);
  document.getElementById("balance").textContent = formatCurrency(balance);
  document.getElementById("artBalance").textContent = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(balance);
}

function createTransactionElement(item) {
  const article = document.createElement("article");
  article.className = "transaction-item";

  const icon = document.createElement("span");
  icon.className = `transaction-icon ${item.type}`;
  icon.textContent = item.type === "income" ? "↙" : "↗";
  icon.setAttribute("aria-hidden", "true");

  const info = document.createElement("div");
  info.className = "transaction-info";

  const title = document.createElement("strong");
  title.textContent = item.description;

  const details = document.createElement("small");
  details.textContent = `${item.category} · ${formatDate(item.date)}`;
  info.append(title, details);

  const right = document.createElement("div");
  right.className = "transaction-right";

  const amount = document.createElement("span");
  amount.className = `transaction-amount ${item.type}`;
  amount.textContent = `${item.type === "income" ? "+" : "−"}${formatCurrency(item.amount)}`;

  const editButton = document.createElement("button");
  editButton.className = "action-button";
  editButton.type = "button";
  editButton.textContent = "✎";
  editButton.title = `Edit ${item.description}`;
  editButton.setAttribute("aria-label", `Edit ${item.description}`);
  editButton.addEventListener("click", () => startEditing(item.id));

  const deleteButton = document.createElement("button");
  deleteButton.className = "action-button";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.title = `Delete ${item.description}`;
  deleteButton.setAttribute("aria-label", `Delete ${item.description}`);
  deleteButton.addEventListener("click", () => deleteTransaction(item.id));

  right.append(amount, editButton, deleteButton);
  article.append(icon, info, right);
  return article;
}

function renderTransactions() {
  transactionList.querySelectorAll(".transaction-item").forEach(item => item.remove());

  const searchTerm = searchInput.value.trim().toLowerCase();
  const selectedType = filterType.value;

  const visibleTransactions = transactions
    .filter(item => selectedType === "all" || item.type === selectedType)
    .filter(item => `${item.description} ${item.category}`.toLowerCase().includes(searchTerm))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  emptyState.classList.toggle("hidden", visibleTransactions.length > 0);
  if (transactions.length === 0) {
    emptyState.querySelector("h3").textContent = "No transactions yet";
    emptyState.querySelector("p").textContent = "Your activity will appear here once you add your first transaction.";
  } else if (visibleTransactions.length === 0) {
    emptyState.querySelector("h3").textContent = "No matching transactions";
    emptyState.querySelector("p").textContent = "Try changing your search or filter.";
  }

  visibleTransactions.forEach(item => transactionList.appendChild(createTransactionElement(item)));
  document.getElementById("transactionCount").textContent =
    `${visibleTransactions.length} ${visibleTransactions.length === 1 ? "transaction" : "transactions"}`;
  renderCategorySummary();
}

function renderCategorySummary() {
  const container = document.getElementById("categorySummary");
  container.replaceChildren();

  const totals = transactions
    .filter(item => item.type === "expense")
    .reduce((result, item) => {
      result[item.category] = (result[item.category] || 0) + item.amount;
      return result;
    }, {});

  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    const message = document.createElement("p");
    message.className = "muted-text";
    message.textContent = "Add an expense to see your category breakdown.";
    container.appendChild(message);
    return;
  }

  const totalExpenses = entries.reduce((sum, entry) => sum + entry[1], 0);
  entries.forEach(([category, amount]) => {
    const row = document.createElement("div");
    row.className = "category-row";

    const meta = document.createElement("div");
    meta.className = "category-meta";

    const name = document.createElement("span");
    name.textContent = category;
    const value = document.createElement("span");
    value.textContent = `${formatCurrency(amount)} · ${Math.round(amount / totalExpenses * 100)}%`;
    meta.append(name, value);

    const track = document.createElement("div");
    track.className = "progress-track";
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    fill.style.width = `${(amount / totalExpenses) * 100}%`;
    track.appendChild(fill);

    row.append(meta, track);
    container.appendChild(row);
  });
}

function clearErrors() {
  ["descriptionError", "amountError", "dateError"].forEach(id => {
    document.getElementById(id).textContent = "";
  });
  formMessage.textContent = "";
}

function validateForm() {
  clearErrors();
  let isValid = true;

  if (!descriptionInput.value.trim()) {
    document.getElementById("descriptionError").textContent = "Please enter a description.";
    isValid = false;
  }
  const amount = Number(amountInput.value);
  if (!amountInput.value || !Number.isFinite(amount) || amount <= 0) {
    document.getElementById("amountError").textContent = "Enter an amount greater than zero.";
    isValid = false;
  }
  if (!dateInput.value) {
    document.getElementById("dateError").textContent = "Please select a date.";
    isValid = false;
  }
  if (!isValid) formMessage.textContent = "Please correct the highlighted fields.";
  return isValid;
}

function resetForm() {
  form.reset();
  dateInput.value = new Date().toISOString().slice(0, 10);
  typeInput.value = "income";
  editingId = null;
  submitButton.textContent = "＋ Add transaction";
  document.getElementById("formTitle").textContent = "New transaction";
  cancelEditButton.classList.add("hidden");
  clearErrors();
}

function startEditing(id) {
  const item = transactions.find(transaction => transaction.id === id);
  if (!item) return;

  editingId = id;
  descriptionInput.value = item.description;
  amountInput.value = item.amount;
  typeInput.value = item.type;
  categoryInput.value = item.category;
  dateInput.value = item.date;
  submitButton.textContent = "Save changes";
  document.getElementById("formTitle").textContent = "Edit transaction";
  cancelEditButton.classList.remove("hidden");
  clearErrors();
  descriptionInput.focus();
  document.querySelector(".form-panel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function deleteTransaction(id) {
  const item = transactions.find(transaction => transaction.id === id);
  if (!item) return;
  if (!window.confirm(`Delete "${item.description}"?`)) return;

  transactions = transactions.filter(transaction => transaction.id !== id);
  saveTransactions();
  updateSummary();
  renderTransactions();
  if (editingId === id) resetForm();
}

form.addEventListener("submit", event => {
  event.preventDefault();
  if (!validateForm()) return;

  const transactionData = {
    description: descriptionInput.value.trim(),
    amount: Number(Number(amountInput.value).toFixed(2)),
    type: typeInput.value,
    category: categoryInput.value,
    date: dateInput.value
  };

  if (editingId !== null) {
    transactions = transactions.map(item =>
      item.id === editingId ? { ...item, ...transactionData } : item
    );
  } else {
    transactions.push({
      id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      ...transactionData,
      createdAt: Date.now()
    });
  }

  saveTransactions();
  updateSummary();
  renderTransactions();
  resetForm();
});

cancelEditButton.addEventListener("click", resetForm);
searchInput.addEventListener("input", renderTransactions);
filterType.addEventListener("change", renderTransactions);

document.getElementById("exportButton").addEventListener("click", () => {
  if (transactions.length === 0) {
    window.alert("There are no transactions to export yet.");
    return;
  }

  const headers = ["Description", "Amount", "Type", "Category", "Date"];
  const rows = transactions.map(item => [
    item.description, item.amount, item.type, item.category, item.date
  ]);
  const csvContent = [headers, ...rows]
    .map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "moneymate-transactions.csv";
  link.click();
  URL.revokeObjectURL(url);
});

const themeToggle = document.getElementById("themeToggle");
function applyTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  themeToggle.textContent = theme === "dark" ? "☀" : "☾";
  themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
}
const savedTheme = localStorage.getItem(THEME_KEY) || "light";
applyTheme(savedTheme);
themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("dark") ? "light" : "dark";
  localStorage.setItem(THEME_KEY, nextTheme);
  applyTheme(nextTheme);
});

document.getElementById("todayLabel").textContent = new Date().toLocaleDateString("en-IN", {
  weekday: "short", day: "numeric", month: "short", year: "numeric"
});
dateInput.value = new Date().toISOString().slice(0, 10);
updateSummary();
renderTransactions();
