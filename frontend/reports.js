/**
 * =====================================================================
 * EventSphere – reports.js
 * Executive Reports & Overall Analytics Controller
 * =====================================================================
 */

let reportsData = null;
let currentTab = 'overall';

// ── BOKEH BACKGROUND ────────────────────────────────────────────────
(function initBokeh() {
  const container = document.getElementById('bokehContainer');
  if (!container) return;
  const colors = ['#2563EB', '#0891B2', '#7C3AED', '#EA580C', '#3B82F6'];
  for (let i = 0; i < 20; i++) {
    const dot = document.createElement('div');
    dot.className = 'bokeh-dot';
    const size = Math.random() * 80 + 20;
    dot.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${Math.random() * 100}vw;
      top: ${Math.random() * 100}vh;
      background: ${colors[Math.floor(Math.random() * colors.length)]};
      filter: blur(${Math.random() * 30 + 20}px);
      animation-duration: ${Math.random() * 15 + 10}s;
      animation-delay: -${Math.random() * 10}s;
    `;
    container.appendChild(dot);
  }
})();

// ── TOAST HELPER ─────────────────────────────────────────────────────
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.style.cssText = `
    background: #0f172a;
    border: 1px solid rgba(255,255,255,0.15);
    color: #f8fafc;
    padding: 12px 18px;
    border-radius: 10px;
    margin-bottom: 10px;
    box-shadow: 0 10px 25px rgba(0,0,0,0.5);
    font-size: 0.85rem;
    display: flex;
    align-items: center;
    gap: 8px;
    animation: slideInToast 0.3s ease-out;
  `;
  toast.innerHTML = `<span>ℹ️</span> <span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// ── FORMATTING HELPERS ──────────────────────────────────────────────
function formatCurrency(amount) {
  const num = parseFloat(amount || 0);
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch (e) {
    return dateStr;
  }
}

// ── INITIAL DATA FETCH ───────────────────────────────────────────────
async function fetchOverallReports() {
  try {
    const res = await fetch('/api/reports/overall');
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    if (data.success) {
      reportsData = data;
      renderAllViews(data);
      renderReportsPieCharts(data);
    } else {
      showToast('Error loading report analytics: ' + (data.error || 'Unknown'), 'error');
    }
  } catch (err) {
    console.error('Failed to load reports:', err);
    showToast('Could not connect to reporting API.', 'error');
  }
}

// ── RENDER ALL VIEWS ────────────────────────────────────────────────
function renderAllViews(data) {
  renderKpiSummary(data.summary);
  renderCategoryBars(data.expenses_by_category, data.summary.total_expenses);
  renderTypeDistribution(data.events_by_type);
  renderOverallEventsTable(data.events);
  renderRecentExpensesTable(data.recent_expenses);
  renderAttendeesTable(data.attendees);
  renderVendorsTable(data.vendors);
  renderBudgetExpensesTable(data.recent_expenses);
  renderVenuesTable(data.venues);
  populateDropdowns(data.events, data.vendors);
}

// ── 1. KPI SUMMARY CARDS ─────────────────────────────────────────────
function renderKpiSummary(sum) {
  if (!sum) return;
  document.getElementById('kpiTotalEvents').textContent = sum.total_events || 0;
  document.getElementById('kpiConfirmedEvents').textContent = `${sum.confirmed_events || 0} Confirmed`;
  document.getElementById('kpiEventsBreakdown').textContent = 
    `${sum.planning_events || 0} in Planning • ${sum.completed_events || 0} Completed`;

  document.getElementById('kpiTotalBudget').textContent = formatCurrency(sum.total_budget);
  const avgB = sum.total_events ? sum.total_budget / sum.total_events : 0;
  document.getElementById('kpiAvgBudget').textContent = `Avg ${formatCurrency(avgB)} per event`;

  document.getElementById('kpiTotalExpenses').textContent = formatCurrency(sum.total_expenses);
  document.getElementById('kpiSpendPercentage').textContent = `${sum.spend_percentage || 0}% Spent`;
  document.getElementById('kpiRemainingBudget').textContent = `Safe Margin: ${formatCurrency(sum.budget_remaining)}`;

  document.getElementById('kpiExpectedAttendees').textContent = (sum.expected_attendees || 0).toLocaleString();
  document.getElementById('kpiRegisteredAttendees').textContent = `${sum.total_attendees || 0} Active Registered`;
  const avgAtt = sum.total_events ? Math.round(sum.expected_attendees / sum.total_events) : 0;
  document.getElementById('kpiAttendeeRate').textContent = `Avg ${avgAtt} attendees per event`;

  document.getElementById('kpiTotalCapacity').textContent = (sum.total_capacity || 0).toLocaleString();
  document.getElementById('kpiVenueUtil').textContent = `${sum.venue_utilization || 0}% Booked`;
  document.getElementById('kpiVenuesCount').textContent = `${sum.total_venues || 0} Venues • ${sum.available_venues || 0} Available`;

  document.getElementById('kpiTotalVendors').textContent = sum.total_vendors || 0;
  document.getElementById('kpiActiveVendors').textContent = `${sum.active_vendors || 0} Active Partners`;
  document.getElementById('kpiVendorExpenses').textContent = `Vendor disbursements: ${formatCurrency(sum.vendor_expenses)}`;

  document.getElementById('totalExpensePill').textContent = formatCurrency(sum.total_expenses);
  document.getElementById('totalEventsPill').textContent = `${sum.total_events || 0} Events`;
}

// ── 2. CATEGORY EXPENSES PROGRESS BARS ──────────────────────────────
function renderCategoryBars(categories, totalExpenses) {
  const container = document.getElementById('categoryBarsList');
  if (!container) return;

  if (!categories || categories.length === 0) {
    container.innerHTML = '<div class="text-muted py-3">No expenses recorded yet.</div>';
    return;
  }

  const colors = [
    'linear-gradient(90deg, #3b82f6, #06b6d4)',
    'linear-gradient(90deg, #8b5cf6, #ec4899)',
    'linear-gradient(90deg, #10b981, #14b8a6)',
    'linear-gradient(90deg, #f59e0b, #ef4444)',
    'linear-gradient(90deg, #6366f1, #a855f7)',
    'linear-gradient(90deg, #06b6d4, #3b82f6)'
  ];

  let html = '';
  categories.forEach((cat, index) => {
    const pct = totalExpenses > 0 ? Math.round((cat.total_amount / totalExpenses) * 100) : 0;
    const gradient = colors[index % colors.length];
    html += `
      <div class="cat-bar-item">
        <div class="bar-label-row">
          <span class="bar-cat-name">${cat.category}</span>
          <span class="bar-cat-amt">${formatCurrency(cat.total_amount)} (${pct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${pct}%; background: ${gradient};"></div>
        </div>
      </div>
    `;
  });
  container.innerHTML = html;
}

// ── 3. EVENTS DISTRIBUTION BY TYPE ──────────────────────────────────
function renderTypeDistribution(types) {
  const container = document.getElementById('typeDistributionGrid');
  if (!container) return;

  if (!types || types.length === 0) {
    container.innerHTML = '<div class="text-muted py-3">No event types recorded.</div>';
    return;
  }

  const badgeColors = {
    Conference: 'badge-blue',
    Workshop: 'badge-teal',
    Cultural: 'badge-purple',
    Hackathon: 'badge-orange',
    Networking: 'badge-green',
    Career: 'badge-cyan',
    Sports: 'badge-teal',
    Celebration: 'badge-purple'
  };

  let html = '';
  types.forEach(t => {
    const cls = badgeColors[t.type] || 'badge-green';
    html += `
      <div class="type-card">
        <span class="type-badge-pill ${cls}">${t.type}</span>
        <div class="type-card-count">${t.count}</div>
        <span class="type-card-sub">${(t.total_attendees || 0).toLocaleString()} Attendees</span>
        <span class="type-card-sub">${formatCurrency(t.total_budget)}</span>
      </div>
    `;
  });
  container.innerHTML = html;
}

// ── 4. OVERALL EVENTS MASTER TABLE ───────────────────────────────────
function renderOverallEventsTable(events) {
  const tbody = document.getElementById('overallEventsTableBody');
  if (!tbody) return;

  if (!events || events.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4">No events found in records.</td></tr>';
    return;
  }

  let html = '';
  events.forEach(e => {
    const budget = parseFloat(e.budget || 0);
    const spent = parseFloat(e.actual_spent || 0);
    const rem = budget - spent;
    const statusClass = `status-${(e.status || 'draft').toLowerCase()}`;

    html += `
      <tr>
        <td>
          <div style="font-weight: 700; color: #f8fafc;">${e.title}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">${e.event_type}</div>
        </td>
        <td>
          <div>${formatDate(e.event_date)}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">${e.start_time} - ${e.end_time}</div>
        </td>
        <td>${e.venue_name || 'Unassigned'}</td>
        <td>${(e.expected_attendees || 0).toLocaleString()}</td>
        <td style="font-weight: 600;">${formatCurrency(budget)}</td>
        <td style="color: #c084fc; font-weight: 600;">${formatCurrency(spent)}</td>
        <td style="color: ${rem >= 0 ? '#4ade80' : '#f87171'}; font-weight: 600;">${formatCurrency(rem)}</td>
        <td><span class="status-pill ${statusClass}">${e.status}</span></td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── 5. RECENT EXPENSES TABLE ─────────────────────────────────────────
function renderRecentExpensesTable(expenses) {
  const tbody = document.getElementById('recentExpensesTableBody');
  if (!tbody) return;

  if (!expenses || expenses.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4">No expenditure logs found.</td></tr>';
    return;
  }

  let html = '';
  expenses.forEach(ex => {
    const statusCls = `status-${(ex.status || 'approved').toLowerCase()}`;
    html += `
      <tr>
        <td>${formatDate(ex.expense_date)}</td>
        <td style="font-weight: 600;">${ex.event_title}</td>
        <td><span class="panel-pill">${ex.category}</span></td>
        <td>${ex.description}</td>
        <td>${ex.vendor_name || 'Direct / Internal'}</td>
        <td style="font-weight: 700; color: #f8fafc;">${formatCurrency(ex.amount)}</td>
        <td><span class="status-pill ${statusCls}">${ex.status}</span></td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── 6. ATTENDEES DIRECTORY TABLE ────────────────────────────────────
function renderAttendeesTable(attendees) {
  const tbody = document.getElementById('attendeesTableBody');
  if (!tbody) return;

  if (!attendees || attendees.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4">No attendees registered yet.</td></tr>';
    return;
  }

  let html = '';
  attendees.forEach(a => {
    html += `
      <tr>
        <td style="font-family: monospace; color: #94a3b8;">#${a.id}</td>
        <td style="font-weight: 700; color: #f8fafc;">${a.name}</td>
        <td><a href="mailto:${a.email}" style="color: #60a5fa; text-decoration: none;">${a.email}</a></td>
        <td>${a.phone || '--'}</td>
        <td>${a.organization || 'Independent'}</td>
        <td><span class="panel-pill">${a.event_count || 1} Event(s)</span></td>
        <td>${formatDate(a.created_at)}</td>
        <td>
          <button class="action-icon-btn" onclick="deleteAttendee(${a.id})" title="Delete Attendee">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── 7. VENDORS DIRECTORY TABLE ──────────────────────────────────────
function renderVendorsTable(vendors) {
  const tbody = document.getElementById('vendorsTableBody');
  if (!tbody) return;

  if (!vendors || vendors.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center py-4">No vendor partners onboarded.</td></tr>';
    return;
  }

  let html = '';
  vendors.forEach(v => {
    const statusCls = `status-${(v.status || 'active').toLowerCase()}`;
    html += `
      <tr>
        <td style="font-family: monospace; color: #94a3b8;">#${v.id}</td>
        <td style="font-weight: 700; color: #f8fafc;">${v.company_name}</td>
        <td><span class="panel-pill">${v.service_type}</span></td>
        <td>${v.contact_person}</td>
        <td><a href="mailto:${v.contact_email}" style="color: #60a5fa; text-decoration: none;">${v.contact_email}</a></td>
        <td>${v.contact_phone || '--'}</td>
        <td style="font-weight: 700; color: #4ade80;">${formatCurrency(v.total_paid || 0)}</td>
        <td><span class="status-pill ${statusCls}">${v.status}</span></td>
        <td>
          <button class="action-icon-btn" onclick="deleteVendor(${v.id})" title="Remove Vendor">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── 8. BUDGET & EXPENSES TAB TABLE ──────────────────────────────────
function renderBudgetExpensesTable(expenses) {
  const tbody = document.getElementById('budgetExpensesTableBody');
  if (!tbody) return;

  if (!expenses || expenses.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center py-4">No itemized expenses found.</td></tr>';
    return;
  }

  let html = '';
  expenses.forEach(ex => {
    const statusCls = `status-${(ex.status || 'approved').toLowerCase()}`;
    html += `
      <tr>
        <td style="font-family: monospace; color: #94a3b8;">#${ex.id}</td>
        <td style="font-weight: 600;">${ex.event_title}</td>
        <td><span class="panel-pill">${ex.category}</span></td>
        <td>${ex.description}</td>
        <td>${ex.vendor_name || 'Direct / Internal'}</td>
        <td style="font-weight: 700; color: #f8fafc;">${formatCurrency(ex.amount)}</td>
        <td>${formatDate(ex.expense_date)}</td>
        <td><span class="status-pill ${statusCls}">${ex.status}</span></td>
        <td>
          <button class="action-icon-btn" onclick="deleteExpense(${ex.id})" title="Delete Expense">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── 9. VENUES UTILIZATION TABLE ─────────────────────────────────────
function renderVenuesTable(venues) {
  const tbody = document.getElementById('venuesTableBody');
  if (!tbody) return;

  if (!venues || venues.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4">No venues registered.</td></tr>';
    return;
  }

  let html = '';
  venues.forEach(v => {
    const statusCls = `status-${(v.status || 'available').toLowerCase()}`;
    html += `
      <tr>
        <td style="font-family: monospace; color: #94a3b8;">#${v.id}</td>
        <td style="font-weight: 700; color: #f8fafc;">${v.name}</td>
        <td>${v.location}</td>
        <td><span class="panel-pill">${v.venue_type} (${v.category})</span></td>
        <td style="font-weight: 600;">${(v.capacity || 0).toLocaleString()} guests</td>
        <td><span class="panel-pill">${v.hosted_events_count || 0} Event(s)</span></td>
        <td><span class="status-pill ${statusCls}">${v.status}</span></td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── POPULATE FORM DROPDOWNS ─────────────────────────────────────────
function populateDropdowns(events, vendors) {
  const eventSelect = document.getElementById('expEventSelect');
  const attEventSelect = document.getElementById('attEventSelect');
  const budgetFilter = document.getElementById('budgetEventFilter');
  const vendorSelect = document.getElementById('expVendorSelect');

  if (events) {
    const eventOptions = events.map(e => `<option value="${e.id}">${e.title} (${formatDate(e.event_date)})</option>`).join('');
    if (eventSelect) eventSelect.innerHTML = `<option value="">Select Event...</option>` + eventOptions;
    if (attEventSelect) attEventSelect.innerHTML = `<option value="">-- No initial event --</option>` + eventOptions;
    if (budgetFilter) budgetFilter.innerHTML = `<option value="">All Events</option>` + eventOptions;
  }

  if (vendors && vendorSelect) {
    const vendorOptions = vendors.map(v => `<option value="${v.id}">${v.company_name} (${v.service_type})</option>`).join('');
    vendorSelect.innerHTML = `<option value="">Direct / Internal</option>` + vendorOptions;
  }
}

// ── TAB SWITCHING ────────────────────────────────────────────────────
function switchTab(tabName) {
  currentTab = tabName;
  document.querySelectorAll('.rep-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.report-tab-pane').forEach(pane => {
    pane.classList.remove('active');
  });
  const targetPane = document.getElementById(`pane-${tabName}`);
  if (targetPane) targetPane.classList.add('active');

  const heading = document.getElementById('pageReportHeading');
  const titles = {
    overall: 'Overall Executive Report',
    attendees: 'Attendees Management & Tracking Report',
    vendors: 'Vendor Contracts & Disbursement Report',
    budget: 'Budget Allocation & Expenditure Ledger',
    venues: 'Venues Capacity & Resource Utilization'
  };
  if (heading && titles[tabName]) {
    heading.textContent = titles[tabName];
  }

  // Update URL query parameter without page reload
  const newUrl = new URL(window.location);
  newUrl.searchParams.set('tab', tabName);
  window.history.replaceState({}, '', newUrl);
}

// ── MODAL HELPERS ───────────────────────────────────────────────────
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

// ── DELETE ACTIONS ──────────────────────────────────────────────────
async function deleteAttendee(id) {
  if (!confirm('Are you sure you want to remove this attendee?')) return;
  try {
    const res = await fetch(`/api/attendees/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Attendee removed successfully');
      fetchOverallReports();
    }
  } catch (err) {
    showToast('Failed to delete attendee', 'error');
  }
}

async function deleteVendor(id) {
  if (!confirm('Are you sure you want to remove this vendor partner?')) return;
  try {
    const res = await fetch(`/api/vendors/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Vendor removed successfully');
      fetchOverallReports();
    }
  } catch (err) {
    showToast('Failed to delete vendor', 'error');
  }
}

async function deleteExpense(id) {
  if (!confirm('Are you sure you want to remove this expense record?')) return;
  try {
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Expense record deleted successfully');
      fetchOverallReports();
    }
  } catch (err) {
    showToast('Failed to delete expense', 'error');
  }
}

// ── CSV EXPORT ──────────────────────────────────────────────────────
function exportCSV() {
  if (!reportsData) {
    showToast('No report data available to export.');
    return;
  }

  let csvContent = "data:text/csv;charset=utf-8,";

  if (currentTab === 'overall') {
    csvContent += "Event Name,Type,Date,Start Time,End Time,Venue,Expected Attendees,Allocated Budget,Actual Spent,Status\r\n";
    (reportsData.events || []).forEach(e => {
      csvContent += `"${e.title}","${e.event_type}","${e.event_date}","${e.start_time}","${e.end_time}","${e.venue_name || ''}",${e.expected_attendees || 0},${e.budget || 0},${e.actual_spent || 0},"${e.status || ''}"\r\n`;
    });
  } else if (currentTab === 'attendees') {
    csvContent += "ID,Name,Email,Phone,Organization,Registered Events Count\r\n";
    (reportsData.attendees || []).forEach(a => {
      csvContent += `${a.id},"${a.name}","${a.email}","${a.phone || ''}","${a.organization || ''}",${a.event_count || 1}\r\n`;
    });
  } else if (currentTab === 'vendors') {
    csvContent += "ID,Company Name,Service Type,Contact Person,Email,Phone,Total Disbursed,Status\r\n";
    (reportsData.vendors || []).forEach(v => {
      csvContent += `${v.id},"${v.company_name}","${v.service_type}","${v.contact_person}","${v.contact_email}","${v.contact_phone || ''}",${v.total_paid || 0},"${v.status || ''}"\r\n`;
    });
  } else {
    csvContent += "ID,Event,Category,Description,Vendor,Amount,Expense Date,Status\r\n";
    (reportsData.recent_expenses || []).forEach(ex => {
      csvContent += `${ex.id},"${ex.event_title}","${ex.category}","${ex.description}","${ex.vendor_name || ''}",${ex.amount || 0},"${ex.expense_date}","${ex.status || ''}"\r\n`;
    });
  }

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `eventsphere_${currentTab}_report_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  showToast(`Exported ${currentTab} report to CSV`);
}

// ── EVENT LISTENERS & SETUP ─────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Check URL query parameters for initial tab
  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('tab') || 'overall';
  switchTab(initialTab);

  // Load report data
  fetchOverallReports();

  // Tab buttons
  document.querySelectorAll('.rep-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Action buttons
  document.getElementById('refreshReportBtn')?.addEventListener('click', () => {
    showToast('Refreshing live report data...');
    fetchOverallReports();
  });

  document.getElementById('printReportBtn')?.addEventListener('click', () => {
    window.print();
  });

  document.getElementById('exportCsvBtn')?.addEventListener('click', exportCSV);

  // Modals Open/Close
  document.getElementById('addAttendeeBtn')?.addEventListener('click', () => openModal('attendeeModal'));
  document.getElementById('closeAttendeeModalBtn')?.addEventListener('click', () => closeModal('attendeeModal'));
  document.getElementById('cancelAttendeeBtn')?.addEventListener('click', () => closeModal('attendeeModal'));

  document.getElementById('addVendorBtn')?.addEventListener('click', () => openModal('vendorModal'));
  document.getElementById('closeVendorModalBtn')?.addEventListener('click', () => closeModal('vendorModal'));
  document.getElementById('cancelVendorBtn')?.addEventListener('click', () => closeModal('vendorModal'));

  document.getElementById('addExpenseBtn')?.addEventListener('click', () => openModal('expenseModal'));
  document.getElementById('closeExpenseModalBtn')?.addEventListener('click', () => closeModal('expenseModal'));
  document.getElementById('cancelExpenseBtn')?.addEventListener('click', () => closeModal('expenseModal'));

  // Form Submissions
  document.getElementById('attendeeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById('attName').value.trim(),
      email: document.getElementById('attEmail').value.trim(),
      phone: document.getElementById('attPhone').value.trim(),
      organization: document.getElementById('attOrg').value.trim(),
      event_id: document.getElementById('attEventSelect').value || null
    };
    try {
      const res = await fetch('/api/attendees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showToast('Attendee registered successfully!');
        closeModal('attendeeModal');
        document.getElementById('attendeeForm').reset();
        fetchOverallReports();
      } else {
        showToast('Error: ' + (data.error || 'Could not save attendee'), 'error');
      }
    } catch (err) {
      showToast('Network error saving attendee', 'error');
    }
  });

  document.getElementById('vendorForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      company_name: document.getElementById('venCompany').value.trim(),
      service_type: document.getElementById('venService').value.trim(),
      contact_person: document.getElementById('venPerson').value.trim(),
      contact_email: document.getElementById('venEmail').value.trim(),
      contact_phone: document.getElementById('venPhone').value.trim()
    };
    try {
      const res = await fetch('/api/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showToast('Vendor onboarded successfully!');
        closeModal('vendorModal');
        document.getElementById('vendorForm').reset();
        fetchOverallReports();
      } else {
        showToast('Error: ' + (data.error || 'Could not save vendor'), 'error');
      }
    } catch (err) {
      showToast('Network error saving vendor', 'error');
    }
  });

  document.getElementById('expenseForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      event_id: parseInt(document.getElementById('expEventSelect').value, 10),
      category: document.getElementById('expCategory').value,
      description: document.getElementById('expDesc').value.trim(),
      amount: parseFloat(document.getElementById('expAmount').value),
      vendor_id: document.getElementById('expVendorSelect').value ? parseInt(document.getElementById('expVendorSelect').value, 10) : null,
      status: document.getElementById('expStatus').value
    };
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showToast('Expense recorded successfully!');
        closeModal('expenseModal');
        document.getElementById('expenseForm').reset();
        fetchOverallReports();
      } else {
        showToast('Error: ' + (data.error || 'Could not save expense'), 'error');
      }
    } catch (err) {
      showToast('Network error saving expense', 'error');
    }
  });

  // Event Table Live Search
  document.getElementById('eventTableSearch')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#overallEventsTableBody tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  // Attendee Table Search
  document.getElementById('attendeeSearchInput')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#attendeesTableBody tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  // Vendor Table Search
  document.getElementById('vendorSearchInput')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#vendorsTableBody tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  // Budget Filter by Event
  document.getElementById('budgetEventFilter')?.addEventListener('change', (e) => {
    const eid = e.target.value;
    if (!reportsData || !reportsData.recent_expenses) return;
    if (!eid) {
      renderBudgetExpensesTable(reportsData.recent_expenses);
    } else {
      const filtered = reportsData.recent_expenses.filter(ex => ex.event_id == eid);
      renderBudgetExpensesTable(filtered);
    }
  });

  // Topbar search global filter
  document.getElementById('topSearchInput')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    if (currentTab === 'overall') {
      const rows = document.querySelectorAll('#overallEventsTableBody tr');
      rows.forEach(r => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    } else if (currentTab === 'attendees') {
      const rows = document.querySelectorAll('#attendeesTableBody tr');
      rows.forEach(r => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    } else if (currentTab === 'vendors') {
      const rows = document.querySelectorAll('#vendorsTableBody tr');
      rows.forEach(r => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    } else if (currentTab === 'budget') {
      const rows = document.querySelectorAll('#budgetExpensesTableBody tr');
      rows.forEach(r => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    }
  });

  // Notification button toast
  document.getElementById('notifBtn')?.addEventListener('click', () => {
    window.location.href = 'notifications.html';
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// REAL-TIME REPORTS PIE CHARTS
// ═══════════════════════════════════════════════════════════════════════════
let repCharts = { budget: null, category: null, expense: null };

function renderReportsPieCharts(data) {
  if (typeof Chart === 'undefined') return;
  const palette = ['#1685FF', '#34D399', '#A78BFA', '#FBBF24', '#F87171', '#2DD4BF', '#EC4899'];
  const summary = data.summary || {};

  // 1. Budget Utilization Pie Chart
  const budCtx = document.getElementById('repBudgetPieChart')?.getContext('2d');
  if (budCtx) {
    if (repCharts.budget) repCharts.budget.destroy();
    const spent = summary.total_expenses || 0;
    const rem = summary.budget_remaining || 0;
    const hasBud = (spent > 0 || rem > 0);
    repCharts.budget = new Chart(budCtx, {
      type: 'pie',
      data: {
        labels: hasBud ? ['Actual Spent', 'Remaining Budget'] : ['No Budget Data'],
        datasets: [{
          data: hasBud ? [spent, rem] : [1],
          backgroundColor: hasBud ? ['#F87171', '#1685FF'] : ['rgba(255,255,255,0.1)'],
          borderColor: '#080D18',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: '#CBD5E1', boxWidth: 12, font: { size: 11 } } } }
      }
    });
  }

  // 2. Event Categories Pie Chart
  const catCtx = document.getElementById('repCategoryPieChart')?.getContext('2d');
  if (catCtx) {
    if (repCharts.category) repCharts.category.destroy();
    const types = (data.events_by_type || []).filter(t => t.count > 0);
    repCharts.category = new Chart(catCtx, {
      type: 'pie',
      data: {
        labels: types.length ? types.map(t => t.type) : ['No Events'],
        datasets: [{
          data: types.length ? types.map(t => t.count) : [1],
          backgroundColor: types.length ? types.map((_, i) => palette[i % palette.length]) : ['rgba(255,255,255,0.1)'],
          borderColor: '#080D18',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: '#CBD5E1', boxWidth: 12, font: { size: 11 } } } }
      }
    });
  }

  // 3. Expense Breakdown Pie Chart
  const expCtx = document.getElementById('repExpensePieChart')?.getContext('2d');
  if (expCtx) {
    if (repCharts.expense) repCharts.expense.destroy();
    const exps = (data.expenses_by_category || []).filter(e => e.total_amount > 0);
    repCharts.expense = new Chart(expCtx, {
      type: 'pie',
      data: {
        labels: exps.length ? exps.map(e => e.category) : ['No Expenses'],
        datasets: [{
          data: exps.length ? exps.map(e => e.total_amount) : [1],
          backgroundColor: exps.length ? exps.map((_, i) => palette[i % palette.length]) : ['rgba(255,255,255,0.1)'],
          borderColor: '#080D18',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: '#CBD5E1', boxWidth: 12, font: { size: 11 } } } }
      }
    });
  }
}
