/**
 * =====================================================================
 * EventSphere – vendors.js
 * Milestone 2: Vendor Onboarding, Contracts, Assignments & Notifications
 * =====================================================================
 */

let vendorsList = [];
let contractsList = [];
let eventsList = [];
let notificationsList = [];
let currentVendorTab = 'directory';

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

// ── TOAST NOTIFICATIONS ──────────────────────────────────────────────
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
    animation: fadeIn 0.25s ease-out;
  `;
  const icon = type === 'error' ? '❌' : type === 'success' ? '✅' : 'ℹ️';
  toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// ── FORMATTING ───────────────────────────────────────────────────────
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

// ── DATA FETCHING ───────────────────────────────────────────────────
async function loadEvents() {
  try {
    const res = await fetch('/api/events');
    eventsList = await res.json();
    populateEventSelects();
  } catch (e) {
    console.error('Failed to load events:', e);
  }
}

function populateEventSelects() {
  const cntEventSelect = document.getElementById('cntEventSelect');
  const asgEventSelect = document.getElementById('asgEventSelect');

  const options = eventsList.map(e => `<option value="${e.id}">${e.title} (${formatDate(e.event_date)})</option>`).join('');

  if (cntEventSelect) {
    cntEventSelect.innerHTML = `<option value="">General Term Contract (No event assigned)</option>` + options;
  }
  if (asgEventSelect) {
    asgEventSelect.innerHTML = `<option value="">Select Event...</option>` + options;
  }
}

async function loadVendors() {
  try {
    const res = await fetch('/api/vendors');
    vendorsList = await res.json();
    renderVendorsTable(vendorsList);
    populateVendorSelects();
    updateKpiMetrics();
  } catch (e) {
    console.error('Failed to load vendors:', e);
    showToast('Failed to load vendor records.', 'error');
  }
}

function populateVendorSelects() {
  const cntSelect = document.getElementById('cntVendorSelect');
  const asgSelect = document.getElementById('asgVendorSelect');

  const options = vendorsList.map(v => `<option value="${v.id}">${v.company_name} (${v.service_type})</option>`).join('');

  if (cntSelect) {
    cntSelect.innerHTML = `<option value="">Choose Vendor...</option>` + options;
  }
  if (asgSelect) {
    asgSelect.innerHTML = `<option value="">Select Vendor...</option>` + options;
  }
}

async function loadContracts() {
  try {
    const res = await fetch('/api/contracts');
    contractsList = await res.json();
    renderContractsTable(contractsList);
    updateKpiMetrics();
  } catch (e) {
    console.error('Failed to load contracts:', e);
  }
}

async function loadNotifications() {
  try {
    const res = await fetch('/api/notifications');
    const data = await res.json();
    if (data.success) {
      notificationsList = data.notifications;
      renderNotifications(notificationsList);
      document.getElementById('vendorNotifBadge').textContent = data.unread_count || 0;
      document.getElementById('kpiUnreadNotifs').textContent = data.unread_count || 0;
    }
  } catch (e) {
    console.error('Failed to load notifications:', e);
  }
}

// ── UPDATE KPI METRICS ──────────────────────────────────────────────
function updateKpiMetrics() {
  const totalV = vendorsList.length;
  const activeV = vendorsList.filter(v => v.status === 'Active').length;

  const totalC = contractsList.length;
  const pendingC = contractsList.filter(c => c.status === 'Pending').length;
  const totalVal = contractsList.reduce((acc, c) => acc + parseFloat(c.cost || 0), 0);

  document.getElementById('kpiTotalVendors').textContent = totalV;
  document.getElementById('kpiActiveVendors').textContent = `${activeV} Active Providers`;

  document.getElementById('kpiTotalContracts').textContent = totalC;
  document.getElementById('kpiPendingContracts').textContent = `${pendingC} Pending Review`;

  document.getElementById('kpiTotalContractValue').textContent = formatCurrency(totalVal);
}

// ── RENDER VENDORS TABLE ────────────────────────────────────────────
function renderVendorsTable(list) {
  const tbody = document.getElementById('vendorsTableBody');
  if (!tbody) return;

  if (!list || list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center py-4">No vendor partners found in directory.</td></tr>`;
    return;
  }

  let html = '';
  list.forEach(v => {
    const statusClass = `status-${(v.status || 'active').toLowerCase()}`;
    const approvalClass = `status-${(v.approval_status || 'approved').toLowerCase()}`;

    html += `
      <tr>
        <td style="font-family: monospace; color: #94a3b8;">#${v.id}</td>
        <td>
          <div style="font-weight: 700; color: #f8fafc;">${v.company_name}</div>
          <span class="service-tag">${v.service_type}</span>
        </td>
        <td>${v.contact_person}</td>
        <td>
          <div><a href="mailto:${v.contact_email}" style="color: #60a5fa; text-decoration: none;">${v.contact_email}</a></div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">${v.contact_phone || '--'}</div>
        </td>
        <td>
          <span class="badge-accent">${v.assigned_events_count || 0} Event(s)</span>
        </td>
        <td>
          <div style="font-weight: 600;">${v.contracts_count || 0} Contract(s)</div>
          <div style="font-size: 0.72rem; color: #4ade80;">${formatCurrency(v.total_contract_value || 0)}</div>
        </td>
        <td><span class="status-badge ${approvalClass}">${v.approval_status || 'Approved'}</span></td>
        <td><span class="status-badge ${statusClass}">${v.status}</span></td>
        <td>
          <button class="icon-action-btn" onclick="deleteVendor(${v.id})" title="Remove Vendor">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            <span>Delete</span>
          </button>
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── RENDER CONTRACTS TABLE ──────────────────────────────────────────
function renderContractsTable(list) {
  const tbody = document.getElementById('contractsTableBody');
  if (!tbody) return;

  if (!list || list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center py-4">No active contracts executed yet.</td></tr>`;
    return;
  }

  let html = '';
  list.forEach(c => {
    const statusClass = `status-${(c.status || 'active').toLowerCase()}`;

    html += `
      <tr>
        <td style="font-family: monospace; font-weight: 700; color: #38bdf8;">${c.contract_number}</td>
        <td>
          <div style="font-weight: 700; color: #f8fafc;">${c.vendor_name}</div>
          <span class="service-tag">${c.service_type || ''}</span>
        </td>
        <td>
          <div style="font-weight: 600;">${c.event_title || 'General Term'}</div>
          ${c.event_date ? `<div style="font-size: 0.72rem; color: var(--text-muted);">${formatDate(c.event_date)}</div>` : ''}
        </td>
        <td style="max-width: 250px;">
          <div style="font-size: 0.8rem; line-height: 1.35; color: #cbd5e1;">${c.service_agreements || '--'}</div>
        </td>
        <td>
          <div style="font-size: 0.8rem;">${formatDate(c.start_date)} - ${formatDate(c.end_date)}</div>
        </td>
        <td>${c.payment_terms || 'Net 30'}</td>
        <td style="font-weight: 700; color: #4ade80;">${formatCurrency(c.cost)}</td>
        <td><span class="status-badge ${statusClass}">${c.status}</span></td>
        <td>
          <button class="icon-action-btn delete-btn" onclick="deleteContract(${c.id})" title="Delete Contract">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── DELETE CONTRACT ─────────────────────────────────────────────────
async function deleteContract(id) {
  if (!confirm('Are you sure you want to remove this contract?')) return;
  try {
    const res = await fetch(`/api/contracts/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadContracts();
      loadVendors();
    } else {
      showToast(data.error || 'Failed to delete contract', 'error');
    }
  } catch (e) {
    showToast('Network error deleting contract', 'error');
  }
}

// ── RENDER NOTIFICATIONS ────────────────────────────────────────────
function renderNotifications(list) {
  const container = document.getElementById('notificationsList');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = `<div class="text-muted py-4 text-center">No notifications recorded yet.</div>`;
    return;
  }

  const icons = {
    assignment: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>`,
    contract_update: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    schedule_change: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    payment_reminder: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
    general: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
  };

  container.innerHTML = list.map(n => {
    const unreadCls = n.is_read ? '' : 'unread';
    const typeCls = `notif-${n.type || 'general'}`;
    const icon = icons[n.type] || icons.general;

    return `
      <div class="notif-item ${unreadCls}">
        <div class="notif-icon-circle ${typeCls}">
          ${icon}
        </div>
        <div class="notif-body">
          <div class="notif-title-row">
            <span class="notif-title">${n.title}</span>
            <span class="notif-time">${formatDate(n.created_at)}</span>
          </div>
          <p class="notif-message">${n.message}</p>
        </div>
      </div>
    `;
  }).join('');
}

// ── DELETE VENDOR ───────────────────────────────────────────────────
async function deleteVendor(id) {
  if (!confirm('Are you sure you want to remove this vendor? Associated contracts and assignments will also be deleted.')) {
    return;
  }
  try {
    const res = await fetch(`/api/vendors/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadVendors();
      loadContracts();
    } else {
      showToast(data.error || 'Failed to delete vendor', 'error');
    }
  } catch (e) {
    showToast('Network error deleting vendor', 'error');
  }
}

// ── TAB SWITCHING ───────────────────────────────────────────────────
function switchVendorTab(tab) {
  currentVendorTab = tab;
  document.querySelectorAll('.vtab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.vendor-tab-pane').forEach(pane => {
    pane.classList.remove('active');
  });
  const target = document.getElementById(`pane-${tab}`);
  if (target) target.classList.add('active');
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

// ── CSV EXPORT ──────────────────────────────────────────────────────
function exportVendorsCSV() {
  if (!vendorsList || vendorsList.length === 0) {
    showToast('No vendor records to export.');
    return;
  }

  let csv = "data:text/csv;charset=utf-8,";
  csv += "ID,Company Name,Service Type,Contact Person,Email,Phone,Assigned Events,Active Contracts,Total Value,Approval Status,Status\r\n";

  vendorsList.forEach(v => {
    csv += `${v.id},"${v.company_name}","${v.service_type}","${v.contact_person}","${v.contact_email}","${v.contact_phone || ''}",${v.assigned_events_count || 0},${v.contracts_count || 0},${v.total_contract_value || 0},"${v.approval_status || ''}","${v.status || ''}"\r\n`;
  });

  const encoded = encodeURI(csv);
  const link = document.createElement("a");
  link.setAttribute("href", encoded);
  link.setAttribute("download", `eventsphere_vendors_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  showToast('Exported vendor directory to CSV.');
}

// ── EVENT LISTENERS ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadEvents();
  loadVendors();
  loadContracts();
  loadNotifications();

  // Tab buttons
  document.querySelectorAll('.vtab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchVendorTab(btn.dataset.tab));
  });

  // Table filters
  document.getElementById('vendorSearchInput')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#vendorsTableBody tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  document.getElementById('contractSearchInput')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#contractsTableBody tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  // Modals
  document.getElementById('openOnboardModalBtn')?.addEventListener('click', () => openModal('onboardModal'));
  document.getElementById('closeOnboardModalBtn')?.addEventListener('click', () => closeModal('onboardModal'));
  document.getElementById('cancelOnboardBtn')?.addEventListener('click', () => closeModal('onboardModal'));

  const openContractModal = () => {
    const alertBox = document.getElementById('contractModalAlert');
    if (alertBox) {
      alertBox.style.display = 'none';
      alertBox.textContent = '';
    }
    openModal('contractModal');
  };
  document.getElementById('openContractModalBtn')?.addEventListener('click', openContractModal);
  document.getElementById('openNewContractBtn')?.addEventListener('click', openContractModal);
  document.getElementById('closeContractModalBtn')?.addEventListener('click', () => closeModal('contractModal'));
  document.getElementById('cancelContractBtn')?.addEventListener('click', () => closeModal('contractModal'));

  document.getElementById('openAssignModalBtn')?.addEventListener('click', () => openModal('assignModal'));
  document.getElementById('closeAssignModalBtn')?.addEventListener('click', () => closeModal('assignModal'));
  document.getElementById('cancelAssignBtn')?.addEventListener('click', () => closeModal('assignModal'));

  document.getElementById('notifBtn')?.addEventListener('click', () => {
    window.location.href = 'notifications.html';
  });

  document.getElementById('exportVendorsCsvBtn')?.addEventListener('click', exportVendorsCSV);

  // Mark all notifications read
  document.getElementById('markNotifsReadBtn')?.addEventListener('click', async () => {
    try {
      await fetch('/api/notifications/mark-read', { method: 'POST' });
      loadNotifications();
      showToast('All notifications marked as read.');
    } catch (e) {
      console.error(e);
    }
  });

  // Form Submissions
  document.getElementById('onboardVendorForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      company_name: document.getElementById('onbCompany').value.trim(),
      service_type: document.getElementById('onbService').value.trim(),
      contact_person: document.getElementById('onbPerson').value.trim(),
      contact_email: document.getElementById('onbEmail').value.trim(),
      contact_phone: document.getElementById('onbPhone').value.trim(),
      document_url: document.getElementById('onbDoc').value.trim(),
      approval_status: document.getElementById('onbApproval').value
    };

    try {
      const res = await fetch('/api/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showToast('Vendor onboarded successfully!', 'success');
        closeModal('onboardModal');
        document.getElementById('onboardVendorForm').reset();
        loadVendors();
        loadNotifications();
      } else {
        showToast(data.error || 'Onboarding failed.', 'error');
      }
    } catch (err) {
      showToast('Network error onboarding vendor.', 'error');
    }
  });

  // Helper to parse dates flexibly (supports YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY)
  function parseDateFlexible(dStr) {
    if (!dStr) return null;
    dStr = String(dStr).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(dStr)) {
      return new Date(dStr + 'T00:00:00');
    }
    const m = dStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (m) {
      return new Date(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}T00:00:00`);
    }
    const d = new Date(dStr);
    return isNaN(d.getTime()) ? null : d;
  }

  function formatToISODate(dStr) {
    if (!dStr) return '';
    dStr = String(dStr).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return dStr;
    const m = dStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (m) {
      return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    const d = parseDateFlexible(dStr);
    if (d) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    return dStr;
  }

  function setContractModalAlert(msg, type = 'error') {
    const alertBox = document.getElementById('contractModalAlert');
    if (!alertBox) return;
    if (!msg) {
      alertBox.style.display = 'none';
      alertBox.textContent = '';
      return;
    }
    alertBox.className = `modal-alert ${type}`;
    alertBox.style.display = 'flex';
    const icon = type === 'success' ? '✓ ' : '⚠ ';
    alertBox.innerHTML = `<span>${icon}</span> <span>${msg}</span>`;
  }

  let isExecutingContract = false;

  async function handleContractSubmit(e) {
    if (e) e.preventDefault();
    if (isExecutingContract) return;

    setContractModalAlert(null);

    const submitBtn = document.getElementById('executeContractBtn') || document.querySelector('#createContractForm button[type="submit"]');
    const vendorSelect = document.getElementById('cntVendorSelect');
    const eventSelect = document.getElementById('cntEventSelect');
    const startInput = document.getElementById('cntStartDate');
    const endInput = document.getElementById('cntEndDate');
    const agreementsInput = document.getElementById('cntAgreements');
    const termsInput = document.getElementById('cntTerms');
    const costInput = document.getElementById('cntCost');

    const vendorVal = vendorSelect ? vendorSelect.value : '';
    const eventVal = eventSelect ? eventSelect.value : '';
    const startDate = startInput ? startInput.value : '';
    const endDate = endInput ? endInput.value : '';
    const agreements = agreementsInput ? agreementsInput.value.trim() : '';
    const terms = (termsInput ? termsInput.value.trim() : '') || 'Net 30';
    const cost = costInput ? (parseFloat(costInput.value) || 0.0) : 0.0;

    // Validation checks
    if (!vendorVal) {
      setContractModalAlert('Please select a vendor partner.', 'error');
      showToast('Please select a vendor partner.', 'error');
      vendorSelect?.focus();
      return;
    }
    if (!startDate) {
      setContractModalAlert('Contract Start Date is required.', 'error');
      showToast('Contract Start Date is required.', 'error');
      startInput?.focus();
      return;
    }
    if (!endDate) {
      setContractModalAlert('Contract End Date is required.', 'error');
      showToast('Contract End Date is required.', 'error');
      endInput?.focus();
      return;
    }

    const startObj = parseDateFlexible(startDate);
    const endObj = parseDateFlexible(endDate);
    if (startObj && endObj && startObj.getTime() > endObj.getTime()) {
      setContractModalAlert('Contract Start Date cannot be after End Date.', 'error');
      showToast('Contract Start Date cannot be after End Date.', 'error');
      return;
    }

    if (!agreements) {
      setContractModalAlert('Please specify the Service Agreement Scope.', 'error');
      showToast('Please specify the Service Agreement Scope.', 'error');
      agreementsInput?.focus();
      return;
    }

    const isoStart = formatToISODate(startDate);
    const isoEnd = formatToISODate(endDate);

    const payload = {
      vendor_id: parseInt(vendorVal, 10),
      event_id: eventVal ? parseInt(eventVal, 10) : null,
      start_date: isoStart,
      end_date: isoEnd,
      service_agreements: agreements,
      payment_terms: terms,
      cost: cost
    };

    try {
      isExecutingContract = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
          <svg style="animation: spin 1s linear infinite; display: inline-block; vertical-align: middle; margin-right: 6px;" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10" stroke-opacity="0.25"/>
            <path d="M12 2a10 10 0 0 1 10 10"/>
          </svg>
          Executing...
        `;
      }

      const res = await fetch('/api/contracts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        showToast(data.message || 'Contract executed successfully!', 'success');
        setContractModalAlert(data.message || 'Contract executed successfully!', 'success');
        
        setTimeout(() => {
          closeModal('contractModal');
          document.getElementById('createContractForm')?.reset();
          setContractModalAlert(null);
        }, 600);

        await loadContracts();
        await loadVendors();
        await loadNotifications();
        
        // Immediately navigate to the Contracts & Assignments tab so the user sees the new contract
        switchVendorTab('contracts');
      } else {
        const err = data.error || 'Contract creation failed.';
        setContractModalAlert(err, 'error');
        showToast(err, 'error');
      }
    } catch (err) {
      console.error('Contract execution error:', err);
      const errMsg = 'Network error executing contract: ' + (err.message || 'Connection failed.');
      setContractModalAlert(errMsg, 'error');
      showToast(errMsg, 'error');
    } finally {
      isExecutingContract = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Execute Contract';
      }
    }
  }

  document.getElementById('createContractForm')?.addEventListener('submit', handleContractSubmit);
  document.getElementById('executeContractBtn')?.addEventListener('click', (e) => {
    const form = document.getElementById('createContractForm');
    if (form && !form.checkValidity()) {
      form.reportValidity();
      return;
    }
    handleContractSubmit(e);
  });

  document.getElementById('assignVendorForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      vendor_id: parseInt(document.getElementById('asgVendorSelect').value, 10),
      event_id: parseInt(document.getElementById('asgEventSelect').value, 10),
      service_provided: document.getElementById('asgService').value.trim(),
      cost: parseFloat(document.getElementById('asgCost').value) || 0.0
    };

    try {
      const res = await fetch('/api/vendors/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showToast('Vendor assigned to event successfully!', 'success');
        closeModal('assignModal');
        document.getElementById('assignVendorForm').reset();
        loadVendors();
        loadNotifications();
      } else {
        showToast(data.error || 'Assignment failed.', 'error');
      }
    } catch (err) {
      showToast('Network error assigning vendor.', 'error');
    }
  });

  // Topbar search filter
  document.getElementById('topSearchInput')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#vendorsTableBody tr, #contractsTableBody tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  // Notification bell
  document.getElementById('notifBellBtn')?.addEventListener('click', () => {
    switchVendorTab('notifications');
  });
});
