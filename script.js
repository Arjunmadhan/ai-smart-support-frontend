/*
  script.js
  ---------
  Shared frontend logic. Plain JS + Fetch API, no frameworks.
  Change API_BASE_URL below to match your deployed backend.
*/

// const API_BASE_URL = "http://127.0.0.1:8000";
const API_BASE_URL = "https://ai-smart-support-backend.onrender.com";

// ---------------------------------------------------------------------------
// AUTH HELPERS - token is stored in-memory + a JS variable backed by
// sessionStorage-like pattern using plain JS (no browser storage APIs used
// inside artifacts, but this is a real deployed site, so localStorage is fine here).
// ---------------------------------------------------------------------------
function saveSession(token, role, userId, name) {
  localStorage.setItem("access_token", token);
  localStorage.setItem("role", role);
  localStorage.setItem("user_id", userId);
  localStorage.setItem("user_name", name);
}

function getToken() {
  return localStorage.getItem("access_token");
}

function getRole() {
  return localStorage.getItem("role");
}

function getUserName() {
  return localStorage.getItem("user_name");
}

function clearSession() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("role");
  localStorage.removeItem("user_id");
  localStorage.removeItem("user_name");
}

function logout() {
  clearSession();
  window.location.href = "login.html";
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/*
  Builds the navbar links dynamically based on role - used on shared pages
  like profile.html where the same page serves both customers and admins.
*/
function renderNavbar() {
  const navLinks = document.getElementById("navLinks");
  if (!navLinks) return;

  const role = getRole();
  if (role === "admin") {
    navLinks.innerHTML = `
      <a href="dashboard.html">Support Dashboard</a>
      <a href="profile.html">Profile</a>
      <a href="#" onclick="logout()">Logout</a>
    `;
  } else {
    navLinks.innerHTML = `
      <a href="index.html">Submit Ticket</a>
      <a href="my-tickets.html">My Tickets</a>
      <a href="profile.html">Profile</a>
      <a href="#" onclick="logout()">Logout</a>
    `;
  }
}

// ---------------------------------------------------------------------------
// PAGE: profile.html (shared by both roles)
// ---------------------------------------------------------------------------
async function loadProfile() {
  try {
    const res = await fetch(`${API_BASE_URL}/users/me`, { headers: { ...authHeaders() } });
    const user = await res.json();
    if (!res.ok) throw new Error(user.detail || "Failed to load profile");

    document.getElementById("profileEmail").textContent = user.email;
    document.getElementById("profileName").value = user.name;

    const roleBadge = document.getElementById("profileRoleBadge");
    roleBadge.textContent = user.role === "admin" ? "Support Team (Admin)" : "Customer";
  } catch (err) {
    showAlert("formAlert", err.message, "error");
  }
}

async function updateProfile() {
  const name = document.getElementById("profileName").value.trim();
  if (!name) {
    showAlert("formAlert", "Name cannot be empty.", "error");
    return;
  }

  try {
    const res = await fetch(`${API_BASE_URL}/users/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ name }),
    });
    const user = await res.json();
    if (!res.ok) throw new Error(user.detail || "Failed to update profile");

    localStorage.setItem("user_name", user.name);
    showAlert("formAlert", "Profile updated successfully.", "success");
  } catch (err) {
    showAlert("formAlert", err.message, "error");
  }
}

/*
  Call this at the top of any protected page (index.html, dashboard.html, ticket.html).
  requiredRole: null = just needs to be logged in, "admin" = must be admin.
*/
function requireAuth(requiredRole = null) {
  const token = getToken();
  if (!token) {
    window.location.href = "login.html";
    return false;
  }
  if (requiredRole && getRole() !== requiredRole) {
    alert("You don't have access to this page.");
    window.location.href = getRole() === "admin" ? "dashboard.html" : "my-tickets.html";
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Shared UI helpers
// ---------------------------------------------------------------------------
function showAlert(elementId, message, type = "success") {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = message;
  el.className = `alert show ${type}`;
  setTimeout(() => el.classList.remove("show"), 4000);
}

function statusToClass(status) {
  return "status-" + status.toLowerCase().replace(/\s+/g, "-");
}

function priorityToClass(priority) {
  if (!priority) return "";
  return "priority-" + priority.toLowerCase();
}

// ---------------------------------------------------------------------------
// PAGE: login.html
// ---------------------------------------------------------------------------
async function handleLogin(event) {
  event.preventDefault();
  const loginBtn = document.getElementById("loginBtn");
  loginBtn.disabled = true;
  loginBtn.textContent = "Logging in...";

  const payload = {
    email: document.getElementById("email").value.trim(),
    password: document.getElementById("password").value,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Login failed");

    saveSession(data.access_token, data.role, data.user_id, data.name);
    window.location.href = data.role === "admin" ? "dashboard.html" : "my-tickets.html";
  } catch (err) {
    showAlert("formAlert", err.message, "error");
    loginBtn.disabled = false;
    loginBtn.textContent = "Login";
  }
}

// ---------------------------------------------------------------------------
// PAGE: register.html
// ---------------------------------------------------------------------------
function toggleAdminCode() {
  const role = document.getElementById("role").value;
  document.getElementById("adminCodeGroup").style.display = role === "admin" ? "block" : "none";
}

async function handleRegister(event) {
  event.preventDefault();
  const registerBtn = document.getElementById("registerBtn");
  registerBtn.disabled = true;
  registerBtn.textContent = "Creating account...";

  const payload = {
    name: document.getElementById("name").value.trim(),
    email: document.getElementById("email").value.trim(),
    password: document.getElementById("password").value,
    role: document.getElementById("role").value,
    admin_code: document.getElementById("admin_code").value || null,
  };

  try {
    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Registration failed");

    saveSession(data.access_token, data.role, data.user_id, data.name);
    window.location.href = data.role === "admin" ? "dashboard.html" : "my-tickets.html";
  } catch (err) {
    showAlert("formAlert", err.message, "error");
    registerBtn.disabled = false;
    registerBtn.textContent = "Register";
  }
}

// ---------------------------------------------------------------------------
// PAGE: index.html (Customer - submit ticket + view own tickets)
// ---------------------------------------------------------------------------
async function submitTicket(event) {
  event.preventDefault();

  const payload = {
    subject: document.getElementById("subject").value.trim(),
    description: document.getElementById("description").value.trim(),
  };

  const submitBtn = document.getElementById("submitBtn");
  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";

  try {
    const createRes = await fetch(`${API_BASE_URL}/tickets`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload),
    });

    const ticket = await createRes.json();
    if (!createRes.ok) throw new Error(ticket.detail || "Failed to create ticket");

    submitBtn.textContent = "Analyzing with AI...";
    await fetch(`${API_BASE_URL}/tickets/${ticket.id}/analyze`, {
      method: "POST",
      headers: { ...authHeaders() },
    });

    window.location.href = `ticket.html?id=${ticket.id}`;
  } catch (err) {
    showAlert("formAlert", err.message, "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Ticket";
  }
}

async function loadMyTickets() {
  const tbody = document.getElementById("myTicketsBody");
  if (!tbody) return;

  try {
    const res = await fetch(`${API_BASE_URL}/tickets`, { headers: { ...authHeaders() } });
    const tickets = await res.json();
    if (!res.ok) throw new Error(tickets.detail || "Failed to load tickets");

    if (tickets.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-state">No tickets submitted yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = tickets.map(t => `
      <tr onclick="window.location.href='ticket.html?id=${t.id}'">
        <td>${t.subject}</td>
        <td>${t.priority ? `<span class="badge ${priorityToClass(t.priority)}">${t.priority}</span>` : "—"}</td>
        <td><span class="badge ${statusToClass(t.status)}">${t.status}</span></td>
        <td>${new Date(t.created_at).toLocaleDateString()}</td>
      </tr>
    `).join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4">Error: ${err.message}</td></tr>`;
  }
}

// ---------------------------------------------------------------------------
// PAGE: dashboard.html (Admin - all tickets)
// ---------------------------------------------------------------------------
async function loadDashboard() {
  const tbody = document.getElementById("ticketsTableBody");
  const emptyState = document.getElementById("emptyState");
  const loading = document.getElementById("loadingState");

  try {
    const res = await fetch(`${API_BASE_URL}/tickets`, { headers: { ...authHeaders() } });
    const tickets = await res.json();
    if (!res.ok) throw new Error(tickets.detail || "Failed to load tickets");

    loading.style.display = "none";

    if (tickets.length === 0) {
      emptyState.style.display = "block";
      return;
    }

    tbody.innerHTML = tickets.map(t => `
      <tr onclick="window.location.href='ticket.html?id=${t.id}'">
        <td>${t.subject}</td>
        <td>${t.customer_name}</td>
        <td>${t.category || "—"}</td>
        <td>${t.priority ? `<span class="badge ${priorityToClass(t.priority)}">${t.priority}</span>` : "—"}</td>
        <td><span class="badge ${statusToClass(t.status)}">${t.status}</span></td>
        <td>${new Date(t.created_at).toLocaleDateString()}</td>
        <td class="actions-cell" onclick="event.stopPropagation()">
          <button class="btn danger" onclick="deleteTicket('${t.id}')">Delete</button>
        </td>
      </tr>
    `).join("");
  } catch (err) {
    loading.textContent = "Error loading tickets: " + err.message;
  }
}

async function deleteTicket(ticketId) {
  if (!confirm("Delete this ticket permanently?")) return;
  try {
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}`, {
      method: "DELETE",
      headers: { ...authHeaders() },
    });
    if (!res.ok && res.status !== 204) throw new Error("Failed to delete ticket");
    loadDashboard();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

// ---------------------------------------------------------------------------
// PAGE: ticket.html (Detail + AI analysis + reply thread + status update)
// ---------------------------------------------------------------------------
function getTicketIdFromUrl() {
  return new URLSearchParams(window.location.search).get("id");
}

async function loadTicketDetail() {
  const ticketId = getTicketIdFromUrl();
  if (!ticketId) {
    document.getElementById("ticketContent").innerHTML = "<p>No ticket ID provided.</p>";
    return;
  }

  try {
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}`, { headers: { ...authHeaders() } });
    const t = await res.json();
    if (!res.ok) throw new Error(t.detail || "Ticket not found");
    renderTicketDetail(t);
  } catch (err) {
    document.getElementById("ticketContent").innerHTML = `<p>Error: ${err.message}</p>`;
  }
}

function renderRepliesHtml(replies) {
  if (!replies || replies.length === 0) {
    return `<p class="subtitle">No replies yet.</p>`;
  }
  return replies.map(r => `
    <div class="result-box" style="margin-top:10px; border-left-color:${r.sender_role === 'admin' ? '#0f2a4a' : '#c9a227'};">
      <p><strong>${r.sender_role === 'admin' ? 'Support Team' : 'You'}</strong> &middot; ${new Date(r.created_at).toLocaleString()}</p>
      <p>${r.message}</p>
    </div>
  `).join("");
}

function renderTicketDetail(t) {
  const isAdmin = getRole() === "admin";

  document.getElementById("ticketContent").innerHTML = `
    <h2>${t.subject}</h2>
    <div class="ticket-meta">
      <span class="badge ${statusToClass(t.status)}">${t.status}</span>
      ${t.priority ? `<span class="badge ${priorityToClass(t.priority)}">${t.priority} priority</span>` : ""}
      ${t.category ? `<span class="badge status-in-progress">${t.category}</span>` : ""}
    </div>
    <p class="subtitle">From ${t.customer_name} (${t.email}) &middot; Ticket ID: ${t.id}</p>

    <div class="form-group">
      <label>Original Description</label>
      <p>${t.description}</p>
    </div>

    ${t.summary ? `
      <div class="result-box">
        <h3>AI Summary</h3>
        <p>${t.summary}</p>
        <h3>Suggested Solution</h3>
        <p>${t.suggested_solution}</p>
        <h3>Sentiment</h3>
        <p>${t.sentiment}</p>
      </div>
    ` : `
      <div class="result-box">
        <p>AI analysis not available yet.</p>
        <button class="btn gold" onclick="runAnalysis('${t.id}')">Run AI Analysis</button>
      </div>
    `}

    ${isAdmin ? `
      <div class="form-group" style="margin-top:24px;">
        <label>Update Status</label>
        <select id="statusSelect" class="select-status">
          <option value="Open" ${t.status === "Open" ? "selected" : ""}>Open</option>
          <option value="In Progress" ${t.status === "In Progress" ? "selected" : ""}>In Progress</option>
          <option value="Resolved" ${t.status === "Resolved" ? "selected" : ""}>Resolved</option>
        </select>
        <button class="btn" style="margin-top:10px;" onclick="updateStatus('${t.id}')">Save Status</button>
      </div>
    ` : ""}

    <div class="form-group" style="margin-top:24px;">
      <label>Reply Thread</label>
      <div id="repliesContainer">${renderRepliesHtml(t.replies)}</div>
    </div>

    ${isAdmin ? `
      <div class="form-group" style="margin-top:18px;">
        <label>Reply to Customer</label>
        <button class="btn gold" type="button" onclick="generateDraft('${t.id}')">Generate AI Draft Reply</button>
        <textarea id="replyMessage" style="margin-top:10px;" placeholder="AI draft will appear here - edit before sending"></textarea>
        <button class="btn" style="margin-top:10px;" onclick="sendReply('${t.id}')">Send Reply</button>
      </div>
    ` : ""}
  `;
}

async function runAnalysis(ticketId) {
  try {
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}/analyze`, {
      method: "POST",
      headers: { ...authHeaders() },
    });
    const t = await res.json();
    if (!res.ok) throw new Error(t.detail || "AI analysis failed");
    renderTicketDetail(t);
  } catch (err) {
    alert("Error: " + err.message);
  }
}

async function updateStatus(ticketId) {
  const newStatus = document.getElementById("statusSelect").value;
  try {
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ status: newStatus }),
    });
    const t = await res.json();
    if (!res.ok) throw new Error(t.detail || "Failed to update status");
    renderTicketDetail(t);
  } catch (err) {
    alert("Error: " + err.message);
  }
}

async function generateDraft(ticketId) {
  try {
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}/draft-reply`, {
      method: "POST",
      headers: { ...authHeaders() },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Failed to generate draft");
    document.getElementById("replyMessage").value = data.draft_reply;
  } catch (err) {
    alert("Error: " + err.message);
  }
}

async function sendReply(ticketId) {
  const message = document.getElementById("replyMessage").value.trim();
  if (!message) {
    alert("Reply message cannot be empty.");
    return;
  }
  try {
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ message }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Failed to send reply");
    loadTicketDetail(); // reload full ticket to show the new reply in the thread
  } catch (err) {
    alert("Error: " + err.message);
  }
}
