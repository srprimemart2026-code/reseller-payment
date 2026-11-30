const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzXcB8kc5zFDr7Iuwj_FM6XV-ZWWP0haB9ihNHlRSJPaPHSiY5eqdI7v3843YSwCQbB/exec";
const ADMIN_PASSCODE = "461381Shirin";

let currentReseller = null;
let currentAvailableBalance = 0;
let isAdminUnlocked = sessionStorage.getItem("sr_admin_auth") === "true";

// Toggle Reseller & Admin Views
const resellerView = document.getElementById("resellerView");
const adminView = document.getElementById("adminView");
const toggleAdminBtn = document.getElementById("toggleAdminBtn");

toggleAdminBtn.addEventListener("click", () => {
  const isAdminVisible = !adminView.classList.contains("hidden");
  if (isAdminVisible) {
    adminView.classList.add("hidden");
    resellerView.classList.remove("hidden");
    toggleAdminBtn.textContent = "Admin";
  } else {
    resellerView.classList.add("hidden");
    adminView.classList.remove("hidden");
    toggleAdminBtn.textContent = "Reseller";
    if (isAdminUnlocked) {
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
    showAlert(msgEl, "Connection error. Please try again.", "error");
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

// Submit Withdraw Request
document.getElementById("withdrawForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentReseller) return;

  const method = document.getElementById("paymentMethod").value;
  const account = document.getElementById("accountNumber").value.trim();
  const amount = Number(document.getElementById("withdrawAmount").value);
  const feedback = document.getElementById("withdrawFeedback");
  const btn = document.getElementById("withdrawSubmitBtn");

  if (amount < 200) {
    showAlert(feedback, "Minimum withdraw amount is ৳200.", "error");
    return;
  }
  if (amount > currentAvailableBalance) {
    showAlert(feedback, `Available balance is ৳${currentAvailableBalance}.`, "error");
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
      showAlert(feedback, `Withdraw request (${result.requestId}) submitted!`, "success");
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
  const enteredPass = document.getElementById("adminPinInput").value;
  const loginMsg = document.getElementById("adminLoginMsg");

  if (enteredPass !== ADMIN_PASSCODE) {
    showAlert(loginMsg, "Incorrect admin password.", "error");
    return;
  }

  isAdminUnlocked = true;
  sessionStorage.setItem("sr_admin_auth", "true");
  loginMsg.classList.add("hidden");
  document.getElementById("adminPinInput").value = "";
  loadAdminDashboard();
});

document.getElementById("refreshAdminBtn").addEventListener("click", loadAdminDashboard);

document.getElementById("logoutAdminBtn").addEventListener("click", () => {
  isAdminUnlocked = false;
  sessionStorage.removeItem("sr_admin_auth");
  document.getElementById("adminDashboard").classList.add("hidden");
  document.getElementById("adminLoginCard").classList.remove("hidden");
});

async function loadAdminDashboard() {
  const loginMsg = document.getElementById("adminLoginMsg");
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getAdminData&pin=${encodeURIComponent(ADMIN_PASSCODE)}`);
    const data = await res.json();

    if (!data.success) {
      showAlert(loginMsg, data.message || "Update Apps Script PIN to 461381Shirin.", "error");
      return;
    }

    document.getElementById("adminLoginCard").classList.add("hidden");
    document.getElementById("adminDashboard").classList.remove("hidden");
    renderAdminTables(data.orders, data.requests);
  } catch (err) {
    showAlert(loginMsg, "Error loading admin data.", "error");
  }
}

function renderAdminTables(orders, requests) {
  const reqBody = document.getElementById("adminRequestsBody");
  reqBody.innerHTML = "";
  requests.slice().reverse().forEach((req) => {
    const isPending = req.status === "Pending";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${req.requestId}</strong></td>
      <td>${req.resellerName} (${req.resellerId})</td>
      <td>${req.method}: <strong>${req.account}</strong></td>
      <td><strong>৳${req.amount}</strong></td>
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

  const ordBody = document.getElementById("adminOrdersBody");
  ordBody.innerHTML = "";
  orders.slice().reverse().forEach((o) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${o.orderId}</strong></td>
      <td>${o.resellerId}</td>
      <td>৳${o.commission}</td>
      <td>${o.deliveryStatus} / ${o.paymentStatus}</td>
      <td>
        <button class="btn btn-primary btn-sm" onclick="markOrderDeliveredPaid('${o.orderId}')">
          Paid
        </button>
      </td>
    `;
    ordBody.appendChild(tr);
  });
}

document.getElementById("addResellerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    action: "addReseller",
    pin: ADMIN_PASSCODE,
    id: document.getElementById("newResellerId").value,
    name: document.getElementById("newResellerName").value,
    phone: document.getElementById("newResellerPhone").value
  };
  await sendAdminPost(payload, "Reseller saved!");
  e.target.reset();
});

document.getElementById("addOrderForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    action: "addOrder",
    pin: ADMIN_PASSCODE,
    orderId: document.getElementById("newOrderId").value,
    resellerId: document.getElementById("orderResellerId").value,
    date: new Date().toISOString().split("T")[0],
    product: document.getElementById("newOrderProduct").value,
    commission: document.getElementById("newOrderCommission").value,
    deliveryStatus: document.getElementById("newDeliveryStatus").value,
    paymentStatus: document.getElementById("newPaymentStatus").value
  };
  await sendAdminPost(payload, "Order saved!");
  e.target.reset();
});

window.approveWithdraw = async function (requestId) {
  const trxId = prompt("Enter Trx ID:");
  if (!trxId) return;
  await sendAdminPost(
    { action: "approveRequest", pin: ADMIN_PASSCODE, requestId, trxId },
    `Request ${requestId} marked Paid!`
  );
};

window.markOrderDeliveredPaid = async function (orderId) {
  const trx = prompt("Enter Trx ID (or 'Done'):") || "Done";
  await sendAdminPost(
    {
      action: "updateOrderStatus",
      pin: ADMIN_PASSCODE,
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
      showAlert(statusEl, data.message || "Failed", "error");
    }
  } catch (err) {
    showAlert(statusEl, "Network error.", "error");
  }
}

function showAlert(el, msg, type) {
  el.textContent = msg;
  el.className = `alert ${type === "error" ? "alert-error" : "alert-success"}`;
  el.classList.remove("hidden");
}
