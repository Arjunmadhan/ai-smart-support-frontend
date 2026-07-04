/*
  script.js
  ---------
  Shared frontend logic. Uses the Fetch API to talk to the FastAPI backend.
  No frameworks — plain JS, as required.

  IMPORTANT: change API_BASE_URL if your backend runs on a different port.
*/

const API_BASE_URL = "https://ai-smart-support-backend.onrender.com";

// ---------------------------------------------------------------------------
// Helper: show a temporary alert message (success/error) on any page
// ---------------------------------------------------------------------------
function showAlert(elementId, message, type = "success") {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = message;
  el.className = `alert show ${type}`;
  setTimeout(() => el.classList.remove("show"), 4000);
}

// ---------------------------------------------------------------------------
// Helper: turns "In Progress" into "status-in-progress" for CSS class names
// ---------------------------------------------------------------------------
function statusToClass(status) {
  return "status-" + status.toLowerCase().replace(/\s+/g, "-");
}

function priorityToClass(priority) {
  if (!priority) return "";
  return "priority-" + priority.toLowerCase();
}

// ---------------------------------------------------------------------------
// PAGE: index.html (Customer submits a ticket)
// ---------------------------------------------------------------------------
async function submitTicket(event) {
  event.preventDefault();

  const payload = {
    customer_name: document.getElementById("customer_name").value.trim(),
    email: document.getElementById("email").value.trim(),
    subject: document.getElementById("subject").value.trim(),
    description: document.getElementById("description").value.trim(),
  };

  const submitBtn = document.getElementById("submitBtn");
  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";

  try {
    // Step 1: Create the ticket
    const createRes = await fetch(`${API_BASE_URL}/tickets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!createRes.ok) {
      const errData = await createRes.json();
      throw new Error(errData.detail ? JSON.stringify(errData.detail) : "Failed to create ticket");
    }

    const ticket = await createRes.json();

    // Step 2: Trigger AI analysis immediately after creation
    submitBtn.textContent = "Analyzing with AI...";
    const analyzeRes = await fetch(`${API_BASE_URL}/tickets/${ticket.id}/analyze`, {
      method: "POST",
    });

    if (!analyzeRes.ok) {
      // Ticket was created but AI analysis failed — still redirect, just without analysis yet.
      showAlert("formAlert", "Ticket submitted, but AI analysis failed. You can retry from the ticket page.", "error");
    }

    // Redirect to the ticket detail page so the customer sees the result
    window.location.href = `ticket.html?id=${ticket.id}`;
  } catch (err) {
    showAlert("formAlert", err.message, "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Ticket";
  }
}

// ---------------------------------------------------------------------------
// PAGE: dashboard.html (Support staff views all tickets)
// ---------------------------------------------------------------------------
async function loadDashboard() {
  const tbody = document.getElementById("ticketsTableBody");
  const emptyState = document.getElementById("emptyState");
  const loading = document.getElementById("loadingState");

  try {
    const res = await fetch(`${API_BASE_URL}/tickets`);
    if (!res.ok) throw new Error("Failed to load tickets");
    const tickets = await res.json();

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
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}`, { method: "DELETE" });
    if (!res.ok && res.status !== 204) throw new Error("Failed to delete ticket");
    loadDashboard(); // refresh the table
  } catch (err) {
    alert("Error: " + err.message);
  }
}

// ---------------------------------------------------------------------------
// PAGE: ticket.html (Single ticket detail + AI analysis + status update)
// ---------------------------------------------------------------------------
function getTicketIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

async function loadTicketDetail() {
  const ticketId = getTicketIdFromUrl();
  if (!ticketId) {
    document.getElementById("ticketContent").innerHTML = "<p>No ticket ID provided.</p>";
    return;
  }

  try {
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}`);
    if (!res.ok) throw new Error("Ticket not found");
    const t = await res.json();
    renderTicketDetail(t);
  } catch (err) {
    document.getElementById("ticketContent").innerHTML = `<p>Error: ${err.message}</p>`;
  }
}

function renderTicketDetail(t) {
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

    <div class="form-group" style="margin-top:24px;">
      <label>Update Status</label>
      <select id="statusSelect" class="select-status">
        <option value="Open" ${t.status === "Open" ? "selected" : ""}>Open</option>
        <option value="In Progress" ${t.status === "In Progress" ? "selected" : ""}>In Progress</option>
        <option value="Resolved" ${t.status === "Resolved" ? "selected" : ""}>Resolved</option>
      </select>
      <button class="btn" style="margin-top:10px;" onclick="updateStatus('${t.id}')">Save Status</button>
    </div>
  `;
}

async function runAnalysis(ticketId) {
  try {
    const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}/analyze`, { method: "POST" });
    if (!res.ok) throw new Error("AI analysis failed");
    const t = await res.json();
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (!res.ok) throw new Error("Failed to update status");
    const t = await res.json();
    renderTicketDetail(t);
  } catch (err) {
    alert("Error: " + err.message);
  }
}
