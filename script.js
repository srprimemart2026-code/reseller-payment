// Sample Reseller Database (Replace or connect with Google Sheets / API later)
const RESELLER_DATA = [
  {
    id: "SR-101",
    name: "Tanvir Hasan",
    phone: "01711000001",
    orders: [
      {
        orderId: "#ORD-501",
        date: "2026-11-20",
        product: "Wireless Neckband Pro",
        commission: 180,
        deliveryStatus: "Delivered",
        paymentStatus: "Paid (Trx: 9X4K)"
      },
      {
        orderId: "#ORD-508",
        date: "2026-11-24",
        product: "Smart Watch Ultra",
        commission: 250,
        deliveryStatus: "Delivered",
        paymentStatus: "Unpaid"
      },
      {
        orderId: "#ORD-514",
        date: "2026-11-27",
        product: "Mini Portable Blender",
        commission: 200,
        deliveryStatus: "Delivered",
        paymentStatus: "Unpaid"
      },
      {
        orderId: "#ORD-519",
        date: "2026-11-29",
        product: "LED Desk Lamp",
        commission: 120,
        deliveryStatus: "In Transit",
        paymentStatus: "Pending Delivery"
      }
    ]
  },
  {
    id: "SR-102",
    name: "Nusrat Jahan",
    phone: "01811000002",
    orders: [
      {
        orderId: "#ORD-503",
        date: "2026-11-21",
        product: "Kitchen Organizer Rack",
        commission: 220,
        deliveryStatus: "Delivered",
        paymentStatus: "Paid (Trx: 3M8P)"
      },
      {
        orderId: "#ORD-511",
        date: "2026-11-26",
        product: "Electric Kettle 2L",
        commission: 190,
        deliveryStatus: "Returned",
        paymentStatus: "Cancelled"
      }
    ]
  }
];

let currentReseller = null;
let currentAvailableBalance = 0;

// DOM Elements
const lookupForm = document.getElementById("lookupForm");
const resellerQueryInput = document.getElementById("resellerQuery");
const lookupMessage = document.getElementById("lookupMessage");
const dashboardArea = document.getElementById("dashboardArea");

const resellerNameEl = document.getElementById("resellerName");
const resellerIdDisplayEl = document.getElementById("resellerIdDisplay");
const resellerPhoneDisplayEl = document.getElementById("resellerPhoneDisplay");

const totalOrdersEl = document.getElementById("totalOrders");
const totalEarnedEl = document.getElementById("totalEarned");
const totalPaidEl = document.getElementById("totalPaid");
const availableBalanceEl = document.getElementById("availableBalance");
const ledgerBody = document.getElementById("ledgerBody");

const withdrawForm = document.getElementById("withdrawForm");
const withdrawFeedback = document.getElementById("withdrawFeedback");
const requestList = document.getElementById("requestList");

// Search Reseller
lookupForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const query = resellerQueryInput.value.trim().toLowerCase();

  const found = RESELLER_DATA.find(
    (r) => r.id.toLowerCase() === query || r.phone === query
  );

  if (!found) {
    dashboardArea.classList.add("hidden");
    showAlert(
      lookupMessage,
      "No reseller found with this ID or phone number. Please check and try again.",
      "error"
    );
    return;
  }

  lookupMessage.classList.add("hidden");
  currentReseller = found;
  renderDashboard(found);
});

// Render Reseller Dashboard
function renderDashboard(reseller) {
  dashboardArea.classList.remove("hidden");

  resellerNameEl.textContent = reseller.name;
  resellerIdDisplayEl.textContent = reseller.id;
  resellerPhoneDisplayEl.textContent = reseller.phone;

  let deliveredCount = 0;
  let totalEarned = 0;
  let totalPaid = 0;
  let available = 0;

  ledgerBody.innerHTML = "";

  reseller.orders.forEach((order) => {
    const isDelivered = order.deliveryStatus === "Delivered";
    const isPaid = order.paymentStatus.startsWith("Paid");

    if (isDelivered) {
      deliveredCount++;
      totalEarned += order.commission;
      if (isPaid) {
        totalPaid += order.commission;
      } else {
        available += order.commission;
      }
    }

    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${order.orderId}</strong></td>
      <td>${order.date}</td>
      <td>${order.product}</td>
      <td><strong>৳${order.commission}</strong></td>
      <td>${getDeliveryBadge(order.deliveryStatus)}</td>
      <td>${getPaymentBadge(order.paymentStatus)}</td>
    `;
    ledgerBody.appendChild(row);
  });

  currentAvailableBalance = available;

  totalOrdersEl.textContent = deliveredCount;
  totalEarnedEl.textContent = `৳${totalEarned}`;
  totalPaidEl.textContent = `৳${totalPaid}`;
  availableBalanceEl.textContent = `৳${available}`;

  // Pre-fill phone number in withdraw form
  document.getElementById("accountNumber").value = reseller.phone;
  withdrawFeedback.classList.add("hidden");
}

function getDeliveryBadge(status) {
  if (status === "Delivered") {
    return `<span class="badge badge-success">Delivered</span>`;
  }
  if (status === "In Transit") {
    return `<span class="badge badge-warning">In Transit</span>`;
  }
  return `<span class="badge badge-danger">${status}</span>`;
}

function getPaymentBadge(status) {
  if (status.startsWith("Paid")) {
    return `<span class="badge badge-success">${status}</span>`;
  }
  if (status === "Unpaid") {
    return `<span class="badge badge-warning">Unpaid (Ready)</span>`;
  }
  return `<span class="badge badge-danger">${status}</span>`;
}

// Handle Withdraw Request
withdrawForm.addEventListener("submit", function (e) {
  e.preventDefault();
  if (!currentReseller) return;

  const method = document.getElementById("paymentMethod").value;
  const account = document.getElementById("accountNumber").value.trim();
  const amount = Number(document.getElementById("withdrawAmount").value);

  if (amount < 200) {
    showAlert(withdrawFeedback, "Minimum withdraw amount is ৳200.", "error");
    return;
  }

  if (amount > currentAvailableBalance) {
    showAlert(
      withdrawFeedback,
      `Insufficient available balance. You can withdraw up to ৳${currentAvailableBalance}.`,
      "error"
    );
    return;
  }

  // Deduct from session display balance
  currentAvailableBalance -= amount;
  availableBalanceEl.textContent = `৳${currentAvailableBalance}`;

  const timestamp = new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });

  if (requestList.querySelector(".muted")) {
    requestList.innerHTML = "";
  }

  const item = document.createElement("li");
  item.innerHTML = `
    <strong>৳${amount}</strong> via <strong>${method}</strong> (${account})<br/>
    <span class="muted">Reseller: ${currentReseller.id} • ${timestamp} • Status: Pending Payout</span>
  `;
  requestList.prepend(item);

  showAlert(
    withdrawFeedback,
    `Withdraw request of ৳${amount} via ${method} submitted successfully!`,
    "success"
  );

  document.getElementById("withdrawAmount").value = "";
});

function showAlert(element, message, type) {
  element.textContent = message;
  element.className = `alert ${type === "error" ? "alert-error" : "alert-success"}`;
  element.classList.remove("hidden");
}
