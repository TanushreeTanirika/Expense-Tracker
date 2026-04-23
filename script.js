const balance = document.getElementById('balance');
const money_plus = document.getElementById('money-plus');
const money_minus = document.getElementById('money-minus');
const list = document.getElementById('list');
const form = document.getElementById('form');
const text = document.getElementById('text');
const amount = document.getElementById('amount');
const userGreeting = document.getElementById('user-greeting');
const logoutBtn = document.getElementById('logout-btn');
const ctx = document.getElementById('expenseChart').getContext('2d');

let transactions = [];
let expenseChart;
const API_URL = '/api/transactions';

// Auth Guard
const token = localStorage.getItem('token');
const username = localStorage.getItem('username');

if (!token) {
    window.location.href = 'auth.html';
} else if (userGreeting && username) {
    userGreeting.innerText = `👋 Welcome, ${username}`;
}

const getHeaders = () => {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
    };
};

if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        window.location.href = 'auth.html';
    });
}

// Chart.js Setup
function updateChart() {
  if (typeof Chart === 'undefined') {
      console.warn('Chart.js is not loaded yet or blocked.');
      return;
  }

  const income = transactions.filter(t => t.amount > 0).reduce((acc, t) => acc + t.amount, 0);
  const expense = Math.abs(transactions.filter(t => t.amount < 0).reduce((acc, t) => acc + t.amount, 0));

  if (expenseChart) {
    expenseChart.destroy();
  }

  expenseChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Income', 'Expense'],
      datasets: [{
        data: [income, expense],
        backgroundColor: ['#10b981', '#ef4444'],
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: '#f3f4f6' } }
      },
      cutout: '75%'
    }
  });
}

// Fetch transactions from backend
async function checkBackendAndInit() {
  try {
    const res = await fetch(API_URL, { headers: getHeaders() });
    
    if (res.status === 401 || res.status === 403) {
        localStorage.removeItem('token');
        window.location.href = 'auth.html';
        return;
    }
    if (!res.ok) throw new Error('Network response was not ok');
    
    const data = await res.json();
    transactions = data;
    init();
  } catch (error) {
    console.error("Fetch error:", error);
    alert('Failed to connect to backend server. Make sure it is running.');
  }
}

// Add transaction to DOM list
function addTransactionDOM(transaction) {
  const sign = transaction.amount < 0 ? '-' : '+';
  const item = document.createElement('li');
  item.classList.add(transaction.amount < 0 ? 'minus' : 'plus');
  item.innerHTML = `
    <span>${transaction.text}</span>
    <span>${sign}₹${Math.abs(transaction.amount).toFixed(2)}</span>
    <button class="delete-btn" onclick="removeTransaction(${transaction.id})"><i class="ph ph-trash"></i></button>
  `;
  list.appendChild(item);
}

// Update the balance, income and expense
function updateValues() {
  const amounts = transactions.map(transaction => transaction.amount);
  const total = amounts.reduce((acc, item) => (acc += item), 0).toFixed(2);
  const income = amounts.filter(item => item > 0).reduce((acc, item) => (acc += item), 0).toFixed(2);
  const expense = (amounts.filter(item => item < 0).reduce((acc, item) => (acc += item), 0) * -1).toFixed(2);

  balance.innerText = `₹${total}`;
  money_plus.innerText = `+₹${income}`;
  money_minus.innerText = `-₹${expense}`;
  updateChart();
}

// Add transaction wrapper
async function addTransaction(e) {
  e.preventDefault();

  if (text.value.trim() === '' || amount.value.trim() === '') {
    alert('Please add a text and amount');
    return;
  }

  const transactionData = {
    text: text.value,
    amount: +amount.value
  };

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(transactionData)
    });
    
    if (!res.ok) {
        const errDesc = await res.text();
        throw new Error(`Failed: ${res.status} ${errDesc}`);
    }
    
    const savedTransaction = await res.json();
    transactions.push(savedTransaction);
    addTransactionDOM(savedTransaction);
    updateValues();

    text.value = '';
    amount.value = '';
  } catch (error) {
    console.error("Secure submit failed: ", error);
    alert(`Error saving transaction: ${error.message}`);
  }
}

// Remove transaction by ID
async function removeTransaction(id) {
  try {
    const res = await fetch(`${API_URL}/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    
    if (res.ok) {
        transactions = transactions.filter(transaction => transaction.id !== id);
        init();
    } else {
        throw new Error("Failed to delete");
    }
  } catch (error) {
    console.error("Secure delete failed: ", error);
    alert('Could not delete transaction');
  }
}

// Init app
function init() {
  list.innerHTML = '';
  transactions.forEach(addTransactionDOM);
  updateValues();
}

form.addEventListener('submit', addTransaction);

// Init on load
checkBackendAndInit();
