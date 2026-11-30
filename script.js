const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzXcB8kc5zFDr7Iuwj_FM6XV-ZWWP0haB9ihNHlRSJPaPHSiY5eqdI7v3843YSwCQbB/exec";

let currentReseller = null;
let currentAvailableBalance = 0;
let adminPin = sessionStorage.getItem("sr_admin_pin") || "";

// Toggle Reseller & Admin Views
const resellerView = document.getElementById("resellerView");
const adminView = document.getElementById("adminView");
const toggleAdminBtn = document.getElementById("toggleAdminBtn");

toggleAdminBtn.addEventListener("click", () => {
  const isAdminVisible = !adminView.classList.contains("hidden");
  if (isAdminVisible) {
    adminView.classList.add("hidden");
    resellerView.classList.remove("hidden");
    toggleAdminBtn.textContent = "Admin Panel";
  } else {
    resellerView.classList.add("hidden");
    adminView.classList.remove("hidden");
    toggleAdminBtn.textContent = "Back to Reseller Portal";
    if (adminPin) {
      loadAdminDashboard();
    }
  }
});

// ==================== RESELLER LOOKUP ====================
document.getElementById("lookupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const query = document.getElementById("resellerQuery").value.trim();
  const btn = document.getElementById("searchBtn");
  const msgEl = document.getElementById("lookupMessage");

  btn.disabled = true;
  btn.textContent = "Checking...";
  msgEl.classList.add("hidden");

  try {
    const res = await fetch(`${SCRIPT_URL}?action=getResellerData&query=${encodeURIComponent(query)}`);
    const data = await res.json();

    if (!data.success) {
      document.getElementById("dashboardArea").classList.add("hidden");
      showAlert(msgEl, data.message || "Reseller not found.", "error");
    } else {
      currentReseller = data.reseller;
      renderResellerDashboard(data.reseller, data.orders, data.requests);
    }
  } catch (err) {
    showAlert(msgEl, "Connection error. Please check your internet or Script permissions.", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Check Balance";
  }
});

function renderResellerDashboard(reseller, orders, requests) {
  document.getElementById("dashboardArea").classList.remove("hidden");
  document.getElementById("resellerName").textContent = reseller.name;
  document.getElementById("resellerIdDisplay").textContent = reseller.id;
  document.getElementById("resellerPhoneDisplay").textContent = reseller.phone;
  document.getElementById("accountNumber").value = reseller.phone;

  let deliveredCount = 0;
  let totalEarned = 0;
  let totalPaid = 0;
  let available = 0;

  const ledgerBody = document.getElementById("ledgerBody");
  ledgerBody.innerHTML = "";

  orders.forEach((o) => {
    const comm = Number(o.commission) || 0;
    const isDelivered = o.deliveryStatus === "Delivered";
    const isPaid = String(o.paymentStatus).startsWith("Paid");

    if (isDelivered) {
      deliveredCount++;
      totalEarned += comm;
      if (isPaid) totalPaid += comm;
      else available += comm;
    }

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${o.orderId}</strong></td>
      <td>${String(o.date).split("T")[0]}</td>
      <td>${o.product}</td>
      <td><strong>৳${comm}</strong></td>
      <td><span class="badge ${isDelivered ? "badge-success" : "badge-warning"}">${o.deliveryStatus}</span></td>
      <td><span class="badge ${isPaid ? "badge-success" : "badge-warning"}">${o.paymentStatus}</span></td>
    `;
    ledgerBody.appendChild(tr);
  });

  currentAvailableBalance = available;
  document.getElementById("totalOrders").textContent = deliveredCount;
  document.getElementById("totalEarned").textContent = `৳${totalEarned}`;
  document.getElementById("totalPaid").textContent = `৳${totalPaid}`;
  document.getElementById("availableBalance").textContent = `৳${available}`;

  // Render Requests
  const reqList = document.getElementById("requestList");
  reqList.innerHTML = requests.length
    ? ""
    : `<li class="muted">No withdraw requests yet.</li>`;

  requests.slice().reverse().forEach((r) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <strong>৳${r.amount}</strong> via ${r.method} (${r.account})<br/>
      <span class="muted">${String(r.date).split("T")[0]} • <strong>${r.status}</strong></span>
    `;
    reqList.appendChild(li);
  });
}

// Submit Withdraw Request to Google Sheet
document.getElementById("withdrawForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentReseller) return;

  const method = document.getElementById("paymentMethod").value;
  const account = document.getElementById("accountNumber").value.trim();
  const amount = Number(document.getElementById("withdrawAmount").value);
  const feedback = document.getElementById("withdrawFeedback");
  const btn = document.getElementById("withdrawSubmitBtn");

  if (amount < 200) {
    showAlert(feedback, "Minimum withdraw is ৳200.", "error");
    return;
  }
  if (amount > currentAvailableBalance) {
    showAlert(feedback, `Max available balance is ৳${currentAvailableBalance}.`, "error");
    return;
  }

  btn.disabled = true;
  btn.textContent = "Submitting...";

  try {
    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "submitWithdraw",
        resellerId: currentReseller.id,
        resellerName: currentReseller.name,
        method,
        account,
        amount
      })
    });
    const result = await res.json();

    if (result.success) {
      showAlert(feedback, `Request (${result.requestId}) saved to sheet!`, "success");
      document.getElementById("withdrawAmount").value = "";
      document.getElementById("lookupForm").dispatchEvent(new Event("submit"));
    }
  } catch (err) {
    showAlert(feedback, "Failed to submit request.", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Submit Withdraw Request";
  }
});

// ==================== ADMIN PANEL ====================
document.getElementById("adminLoginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  adminPin = document.getElementById("adminPinInput").value.trim();
  loadAdminDashboard();
});

document.getElementById("refreshAdminBtn").addEventListener("click", loadAdminDashboard);

document.getElementById("logoutAdminBtn").addEventListener("click", () => {
  adminPin = "";
  sessionStorage.removeItem("sr_admin_pin");
  document.getElementById("adminDashboard").classList.add("hidden");
  document.getElementById("adminLoginCard").classList.remove("hidden");
});

async function loadAdminDashboard() {
  const loginMsg = document.getElementById("adminLoginMsg");
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getAdminData&pin=${encodeURIComponent(adminPin)}`);
    const data = await res.json();

    if (!data.success) {
      showAlert(loginMsg, data.message || "Wrong PIN", "error");
      return;
    }

    sessionStorage.setItem("sr_admin_pin", adminPin);
    loginMsg.classList.add("hidden");
    document.getElementById("adminLoginCard").classList.add("hidden");
    document.getElementById("adminDashboard").classList.remove("hidden");

    renderAdminTables(data.orders, data.requests);
  } catch (err) {
    showAlert(loginMsg, "Error connecting to Google Sheets.", "error");
  }
}

function renderAdminTables(orders, requests) {
  // 1. Withdraw Requests Table
  const reqBody = document.getElementById("adminRequestsBody");
  reqBody.innerHTML = "";
  requests.slice().reverse().forEach((req) => {
    const isPending = req.status === "Pending";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${req.requestId}</strong></td>
      <td>${req.resellerName} (${req.resellerId})</td>
      <td>${req.method} - <strong>${req.account}</strong></td>
      <td><strong>৳${req.amount}</strong></td>
      <td>${String(req.date).split("T")[0]}</td>
      <td>
        ${
          isPending
            ? `<button class="btn btn-success btn-sm" onclick="approveWithdraw('${req.requestId}')">Mark Paid</button>`
            : `<span class="badge badge-success">${req.status}</span>`
        }
      </td>
    `;
    reqBody.appendChild(tr);
  });

  // 2. Orders Management Table
  const ordBody = document.getElementById("adminOrdersBody");
  ordBody.innerHTML = "";
  orders.slice().reverse().forEach((o) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${o.orderId}</strong></td>
      <td>${o.resellerId}</td>
      <td>${o.product}</td>
      <td>৳${o.commission}</td>
      <td>${o.deliveryStatus}</td>
      <td>${o.paymentStatus}</td>
      <td>
        <button class="btn btn-primary btn-sm" onclick="markOrderDeliveredPaid('${o.orderId}')">
          Delivered & Paid
        </button>
      </td>
    `;
    ordBody.appendChild(tr);
  });
}

// Add New Reseller
document.getElementById("addResellerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    action: "addReseller",
    pin: adminPin,
    id: document.getElementById("newResellerId").value,
    name: document.getElementById("newResellerName").value,
    phone: document.getElementById("newResellerPhone").value
  };
  await sendAdminPost(payload, "New reseller saved!");
  e.target.reset();
});

// Add New Order
document.getElementById("addOrderForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    action: "addOrder",
    pin: adminPin,
    orderId: document.getElementById("newOrderId").value,
    resellerId: document.getElementById("orderResellerId").value,
    date: new Date().toISOString().split("T")[0],
    product: document.getElementById("newOrderProduct").value,
    commission: document.getElementById("newOrderCommission").value,
    deliveryStatus: document.getElementById("newDeliveryStatus").value,
    paymentStatus: document.getElementById("newPaymentStatus").value
  };
  await sendAdminPost(payload, "Order added to Google Sheet!");
  e.target.reset();
});

// Approve Withdraw Request
window.approveWithdraw = async function (requestId) {
  const trxId = prompt("Enter bKash/Nagad Transaction ID (last 4 digits or full):");
  if (!trxId) return;
  await sendAdminPost(
    { action: "approveRequest", pin: adminPin, requestId, trxId },
    `Request ${requestId} marked as Paid!`
  );
};

// Quick Mark Order Delivered & Paid
window.markOrderDeliveredPaid = async function (orderId) {
  const trx = prompt("Enter Trx ID for payment (or leave 'Done'):") || "Done";
  await sendAdminPost(
    {
      action: "updateOrderStatus",
      pin: adminPin,
      orderId,
      deliveryStatus: "Delivered",
      paymentStatus: `Paid (Trx: ${trx})`
    },
    `Order ${orderId} updated!`
  );
};

async function sendAdminPost(payload, successMsg) {
  const statusEl = document.getElementById("adminStatusAlert");
  try {
    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      showAlert(statusEl, successMsg, "success");
      loadAdminDashboard();
    } else {
      showAlert(statusEl, data.message || "Action failed", "error");
    }
  } catch (err) {
    showAlert(statusEl, "Network error while saving.", "error");
  }
}

function showAlert(el, msg, type) {
  el.textContent = msg;
  el.className = `alert ${type === "error" ? "alert-error" : "alert-success"}`;
  el.classList.remove("hidden");
}
