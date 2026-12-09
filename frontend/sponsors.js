/**
 * EVENTSPHERE – sponsors.js
 * Sponsors Management & Sponsor Dashboard Controller
 * Handles CRUD, Accept/Pending/Reject approval workflows, confirmation dialogs,
 * real-time filtering, detail inspections, and URL deep-linking.
 */

// Global State
let allSponsors = [];
let currentFilterStatus = 'all';
let currentSearchTerm = '';
let currentEventFilter = '';
let pendingActionSponsor = null;
let pendingActionType = null; // 'approve' | 'pending' | 'reject'

// ── DOM ELEMENTS ─────────────────────────────────
const sponsorsTableBody = document.getElementById('sponsorsTableBody');
const sponsorSearchInput = document.getElementById('sponsorSearchInput');
const eventFilterSelect = document.getElementById('eventFilterSelect');
const refreshSponsorsBtn = document.getElementById('refreshSponsorsBtn');
const openNewSponsorModalBtn = document.getElementById('openNewSponsorModalBtn');

// Modals
const sponsorDetailsModal = document.getElementById('sponsorDetailsModal');
const closeDetailsModalBtn = document.getElementById('closeDetailsModalBtn');
const closeDetailsBtn = document.getElementById('closeDetailsBtn');

const confirmActionModal = document.getElementById('confirmActionModal');
const closeConfirmModalBtn = document.getElementById('closeConfirmModalBtn');
const cancelConfirmBtn = document.getElementById('cancelConfirmBtn');
const executeConfirmBtn = document.getElementById('executeConfirmBtn');

const newSponsorModal = document.getElementById('newSponsorModal');
const closeNewSponsorModalBtn = document.getElementById('closeNewSponsorModalBtn');
const cancelNewSponsorBtn = document.getElementById('cancelNewSponsorBtn');
const newSponsorForm = document.getElementById('newSponsorForm');
const eventSelectInput = document.getElementById('eventSelectInput');

// ── FORMATTERS ───────────────────────────────────
function formatCurrency(amount) {
  const num = parseFloat(amount || 0);
  return '₹' + num.toLocaleString('en-IN');
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch (e) {
    return dateStr;
  }
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return dateStr;
  }
}

// ── TOAST MESSAGES ───────────────────────────────
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.style.cssText = `
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 18px;
    background: rgba(13, 22, 41, 0.95);
    border: 1px solid ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#1685FF'};
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    border-radius: 12px;
    color: #f8fafc;
    font-size: 0.88rem;
    font-weight: 500;
    margin-bottom: 10px;
    animation: fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    backdrop-filter: blur(16px);
  `;

  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : type === 'warning' ? '⏱' : 'ℹ';
  toast.innerHTML = `<span style="font-weight:700; color:${type === 'success' ? '#34d399' : type === 'error' ? '#f87171' : type === 'warning' ? '#fbbf24' : '#60a5fa'};">${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ── BOKEH BACKGROUND ─────────────────────────────
function initBokeh() {
  const container = document.getElementById('bokehContainer');
  if (!container) return;
  const count = 12;
  for (let i = 0; i < count; i++) {
    const orb = document.createElement('div');
    orb.className = 'bokeh-orb';
    const size = Math.random() * 260 + 100;
    orb.style.width = `${size}px`;
    orb.style.height = `${size}px`;
    orb.style.left = `${Math.random() * 100}%`;
    orb.style.top = `${Math.random() * 100}%`;
    orb.style.animationDelay = `${Math.random() * 6}s`;
    orb.style.animationDuration = `${Math.random() * 10 + 12}s`;
    orb.style.opacity = `${Math.random() * 0.15 + 0.05}`;
    container.appendChild(orb);
  }
}

// ── INITIAL LOAD ─────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initBokeh();
  setupEventListeners();
  await loadCurrentUser();
  await loadEventsForDropdown();
  await loadSponsors();
  await loadStats();
  checkUrlParams();
  checkUnreadNotifs();
});

// Check current user
async function loadCurrentUser() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      if (data.authenticated && data.user) {
        const u = data.user;
        const nameEl = document.getElementById('topUserName');
        const roleEl = document.getElementById('topUserRole');
        const avatarEl = document.getElementById('userAvatar');
        if (nameEl) nameEl.textContent = u.name || 'Admin';
        if (roleEl) roleEl.textContent = (u.role || 'Admin').toUpperCase();
        if (avatarEl) avatarEl.textContent = (u.name || 'A')[0].toUpperCase();
      }
    }
  } catch (e) {
    console.error('Error fetching auth state', e);
  }
}

// Load Events for Filter and Modal
async function loadEventsForDropdown() {
  try {
    const res = await fetch('/api/events');
    if (!res.ok) return;
    const events = await res.json();
    
    if (eventFilterSelect) {
      eventFilterSelect.innerHTML = '<option value="">All Events</option>';
      events.forEach(e => {
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = `${e.title} (${e.event_date || 'TBD'})`;
        eventFilterSelect.appendChild(opt);
      });
    }

    if (eventSelectInput) {
      eventSelectInput.innerHTML = '<option value="">-- Select Event --</option>';
      events.forEach(e => {
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = `${e.title} (${e.event_date || 'TBD'})`;
        eventSelectInput.appendChild(opt);
      });
    }
  } catch (e) {
    console.error('Failed to load events for dropdowns', e);
  }
}

// Check unread notifications for topbar badge
async function checkUnreadNotifs() {
  try {
    const res = await fetch('/api/notifications/stats');
    if (res.ok) {
      const data = await res.json();
      const dot = document.getElementById('notifDot');
      if (dot && data.stats) {
        dot.style.display = data.stats.unread > 0 ? 'block' : 'none';
      }
    }
  } catch (e) {}
}

// Check URL Params for deep-linking (e.g. ?id=2)
function checkUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const sponsorId = params.get('id');
  if (sponsorId) {
    setTimeout(() => {
      viewSponsorDetails(parseInt(sponsorId, 10));
    }, 400);
  }
}

// ── LOAD SPONSORS DATA ───────────────────────────
async function loadSponsors() {
  try {
    let url = '/api/sponsors?';
    if (currentFilterStatus && currentFilterStatus !== 'all') {
      url += `status=${encodeURIComponent(currentFilterStatus)}&`;
    }
    if (currentSearchTerm) {
      url += `search=${encodeURIComponent(currentSearchTerm)}&`;
    }
    if (currentEventFilter) {
      url += `event_id=${encodeURIComponent(currentEventFilter)}&`;
    }

    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch sponsors');
    const data = await res.json();

    allSponsors = data.sponsors || [];
    renderSponsorsTable(allSponsors);
    updateTabCounts();
  } catch (err) {
    console.error('Error loading sponsors:', err);
    sponsorsTableBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-cell">
          <div class="empty-state-wrap">
            <div class="empty-icon">⚠</div>
            <div>Error loading sponsor records: ${err.message}</div>
          </div>
        </td>
      </tr>
    `;
  }
}

// Load KPI Stats
async function loadStats() {
  try {
    const res = await fetch('/api/sponsors/stats');
    if (!res.ok) return;
    const data = await res.json();
    const stats = data.stats || {};

    document.getElementById('kpiTotalSponsors').textContent = stats.total_sponsors || 0;
    document.getElementById('kpiPendingRequests').textContent = stats.pending_requests || 0;
    document.getElementById('kpiApprovedSponsors').textContent = stats.approved_sponsors || 0;
    document.getElementById('kpiRejectedRequests').textContent = stats.rejected_requests || 0;
    document.getElementById('kpiTotalInvestment').textContent = formatCurrency(stats.total_investment || 0);

    // Update tab counts
    document.getElementById('countAll').textContent = stats.total_sponsors || 0;
    document.getElementById('countPending').textContent = stats.pending_requests || 0;
    document.getElementById('countApproved').textContent = stats.approved_sponsors || 0;
    document.getElementById('countRejected').textContent = stats.rejected_requests || 0;
  } catch (e) {
    console.error('Failed to load stats', e);
  }
}

function updateTabCounts() {
  loadStats();
}

// ── RENDER TABLE WITH THREE OPTIONS (ACCEPT, PENDING, REJECT) ──
function renderSponsorsTable(sponsors) {
  if (!sponsors || sponsors.length === 0) {
    sponsorsTableBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-cell">
          <div class="empty-state-wrap">
            <div class="empty-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
            </div>
            <div style="font-weight:600; color:#f1f5f9;">No sponsorship records found</div>
            <div style="font-size:0.8rem;">Try adjusting your status filter or submit a new sponsorship request.</div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  sponsorsTableBody.innerHTML = sponsors.map(s => {
    const statusClass = (s.status || 'Pending').toLowerCase();
    const isPending = statusClass === 'pending';
    const isApproved = statusClass === 'approved';
    const isRejected = statusClass === 'rejected';

    return `
      <tr data-id="${s.id}">
        <td>
          <div class="sponsor-cell-title">${escapeHtml(s.company_name || s.sponsor_name)}</div>
          <div class="sponsor-cell-sub">${escapeHtml(s.sponsor_name || '')}</div>
        </td>
        <td>
          <div class="contact-cell-name">${escapeHtml(s.contact_person || '—')}</div>
          <div class="contact-cell-sub">
            <span>${escapeHtml(s.email || '')}</span>
            ${s.phone ? `• <span>${escapeHtml(s.phone)}</span>` : ''}
          </div>
        </td>
        <td>
          <span class="event-cell-tag">${escapeHtml(s.event_title || 'General')}</span>
          <div style="font-size:0.75rem; color:rgba(148,163,184,0.7); margin-top:3px;">
            ${formatDate(s.event_date)}
          </div>
        </td>
        <td>
          <div class="amount-cell-val">${formatCurrency(s.investment_amount)}</div>
          <div class="amount-cell-purpose" title="${escapeHtml(s.investment_purpose || '')}">
            ${escapeHtml(s.investment_purpose || 'General sponsorship')}
          </div>
        </td>
        <td>
          <span style="font-size:0.82rem; color:#cbd5e1;">${formatDate(s.created_at)}</span>
        </td>
        <td>
          <span class="status-badge ${statusClass}">
            ${escapeHtml(s.status || 'Pending')}
          </span>
        </td>
        <td style="text-align: right;">
          <div class="table-actions">
            <!-- Option 1: Accept -->
            ${!isApproved ? `
              <button class="btn-action-sm btn-accept" onclick="promptConfirmAction(${s.id}, 'approve')" title="Accept – Approve the sponsorship request">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                <span>Accept</span>
              </button>
            ` : ''}

            <!-- Option 2: Pending (Keep Under Review) -->
            ${!isPending ? `
              <button class="btn-action-sm btn-pending" onclick="promptConfirmAction(${s.id}, 'pending')" title="Pending – Keep the request under review">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                <span>Pending</span>
              </button>
            ` : ''}

            <!-- Option 3: Reject -->
            ${!isRejected ? `
              <button class="btn-action-sm btn-reject" onclick="promptConfirmAction(${s.id}, 'reject')" title="Reject – Decline the sponsorship request">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                <span>Reject</span>
              </button>
            ` : ''}

            <button class="btn-action-sm btn-details" onclick="viewSponsorDetails(${s.id})" title="View Details">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              <span>Details</span>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ── CONFIRMATION DIALOG FOR ALL THREE OPTIONS ─────
window.promptConfirmAction = function(sponsorId, actionType) {
  const sponsor = allSponsors.find(s => s.id === sponsorId);
  if (!sponsor) return;

  pendingActionSponsor = sponsor;
  pendingActionType = actionType;

  const iconBadge = document.getElementById('confirmIconBadge');
  const titleEl = document.getElementById('confirmModalTitle');
  const subtitleEl = document.getElementById('confirmModalSubtitle');
  const messageEl = document.getElementById('confirmMessageText');
  const sponsorNameEl = document.getElementById('confirmSponsorName');
  const amountEl = document.getElementById('confirmSponsorAmount');
  const confirmBtn = document.getElementById('executeConfirmBtn');

  if (actionType === 'approve') {
    iconBadge.style.background = 'rgba(16, 185, 129, 0.15)';
    iconBadge.style.borderColor = 'rgba(16, 185, 129, 0.4)';
    iconBadge.style.color = '#34d399';
    iconBadge.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>';
    titleEl.textContent = 'Accept Sponsorship Request';
    subtitleEl.textContent = 'Approval System • Capital Commitment';
    messageEl.innerHTML = `Are you sure you want to <strong>ACCEPT</strong> this sponsorship request? The status will update to <strong>Approved</strong> and the investment will be confirmed.`;
    confirmBtn.className = 'action-btn primary-btn';
    confirmBtn.textContent = 'Confirm Approval';
    confirmBtn.style.background = '#1685FF';
  } else if (actionType === 'pending') {
    iconBadge.style.background = 'rgba(245, 158, 11, 0.15)';
    iconBadge.style.borderColor = 'rgba(245, 158, 11, 0.4)';
    iconBadge.style.color = '#fbbf24';
    iconBadge.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
    titleEl.textContent = 'Keep Request Under Review';
    subtitleEl.textContent = 'Approval System • Review Status';
    messageEl.innerHTML = `Are you sure you want to keep this sponsorship request as <strong>PENDING</strong> under review?`;
    confirmBtn.className = 'action-btn btn-pending';
    confirmBtn.textContent = 'Set to Pending';
    confirmBtn.style.background = '#f59e0b';
    confirmBtn.style.color = '#000';
  } else {
    iconBadge.style.background = 'rgba(239, 68, 68, 0.15)';
    iconBadge.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    iconBadge.style.color = '#f87171';
    iconBadge.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
    titleEl.textContent = 'Reject Sponsorship Request';
    subtitleEl.textContent = 'Approval System • Proposal Rejection';
    messageEl.innerHTML = `Are you sure you want to <strong>REJECT</strong> this sponsorship proposal? The status will update to <strong>Rejected</strong>.`;
    confirmBtn.className = 'action-btn btn-reject';
    confirmBtn.textContent = 'Confirm Rejection';
    confirmBtn.style.background = '#dc2626';
    confirmBtn.style.color = '#fff';
  }

  sponsorNameEl.textContent = sponsor.company_name || sponsor.sponsor_name;
  amountEl.textContent = `${formatCurrency(sponsor.investment_amount)} for ${sponsor.event_title || 'Event'}`;

  openModal(confirmActionModal);
};

async function executeAction() {
  if (!pendingActionSponsor || !pendingActionType) return;

  const sponsorId = pendingActionSponsor.id;
  let endpoint = `/api/sponsors/${sponsorId}/approve`;
  if (pendingActionType === 'pending') {
    endpoint = `/api/sponsors/${sponsorId}/pending`;
  } else if (pendingActionType === 'reject') {
    endpoint = `/api/sponsors/${sponsorId}/reject`;
  }

  const btn = document.getElementById('executeConfirmBtn');

  try {
    btn.disabled = true;
    btn.textContent = 'Processing...';

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });

    const result = await res.json();
    if (res.ok && result.success) {
      closeModal(confirmActionModal);
      closeModal(sponsorDetailsModal);
      
      const actionLabels = {
        'approve': 'APPROVED',
        'pending': 'kept under review (Pending)',
        'reject': 'REJECTED'
      };
      
      showToast(
        `Sponsorship request from ${pendingActionSponsor.company_name} ${actionLabels[pendingActionType]}!`,
        pendingActionType === 'approve' ? 'success' : pendingActionType === 'pending' ? 'warning' : 'info'
      );
      await loadSponsors();
      await loadStats();
      checkUnreadNotifs();
    } else {
      showToast(result.error || 'Failed to update sponsorship status', 'error');
    }
  } catch (err) {
    showToast('Network error: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    pendingActionSponsor = null;
    pendingActionType = null;
  }
}

// ── VIEW SPONSOR DETAILS WITH ALL 3 OPTIONS ──────
window.viewSponsorDetails = async function(sponsorId) {
  try {
    const res = await fetch(`/api/sponsors/${sponsorId}`);
    if (!res.ok) throw new Error('Sponsor record not found');
    const data = await res.json();
    const s = data.sponsor;

    document.getElementById('detailCompanyName').textContent = s.company_name || s.sponsor_name;
    document.getElementById('detailSponsorName').textContent = s.sponsor_name ? `Brand / Partner: ${s.sponsor_name}` : 'Institutional Sponsor';
    document.getElementById('detailAmount').textContent = formatCurrency(s.investment_amount);
    document.getElementById('detailEventBadge').textContent = s.event_title || 'General Event';
    document.getElementById('detailPurpose').textContent = s.investment_purpose || 'No special requirements specified.';
    document.getElementById('detailContactPerson').textContent = s.contact_person || '—';
    document.getElementById('detailContactEmail').textContent = s.email ? `✉ ${s.email}` : '';
    document.getElementById('detailContactPhone').textContent = s.phone ? `☎ ${s.phone}` : '';
    document.getElementById('detailEventTitle').textContent = s.event_title || 'General Event';
    document.getElementById('detailEventDate').textContent = s.event_date ? `Date: ${formatDate(s.event_date)}` : '';
    document.getElementById('detailEventType').textContent = s.event_type ? `Category: ${s.event_type}` : '';
    document.getElementById('detailCreatedAt').textContent = formatDateTime(s.created_at);

    // Status badge & reviewer meta
    const statusClass = (s.status || 'Pending').toLowerCase();
    const badgeEl = document.getElementById('detailStatusBadge');
    badgeEl.innerHTML = `<span class="status-badge ${statusClass}">${escapeHtml(s.status || 'Pending')}</span>`;

    const reviewMetaEl = document.getElementById('detailReviewMeta');
    if (s.reviewed_by) {
      reviewMetaEl.innerHTML = `Reviewed by <strong>${escapeHtml(s.reviewed_by)}</strong> on ${formatDateTime(s.reviewed_at)}`;
    } else {
      reviewMetaEl.innerHTML = `Under review by authorized Admin or Organizer.`;
    }

    // Modal Footer: Provide all 3 Options
    const footerEl = document.getElementById('detailsModalFooter');
    footerEl.innerHTML = `
      <button class="action-btn secondary-btn" id="closeDetailsSubBtn">Close</button>
      <button class="action-btn btn-reject" onclick="promptConfirmAction(${s.id}, 'reject')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        <span>Reject</span>
      </button>
      <button class="action-btn btn-pending" onclick="promptConfirmAction(${s.id}, 'pending')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        <span>Keep Pending</span>
      </button>
      <button class="action-btn primary-btn btn-accept" onclick="promptConfirmAction(${s.id}, 'approve')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
        <span>Accept</span>
      </button>
    `;
    document.getElementById('closeDetailsSubBtn')?.addEventListener('click', () => closeModal(sponsorDetailsModal));

    openModal(sponsorDetailsModal);
  } catch (err) {
    showToast('Failed to view sponsor: ' + err.message, 'error');
  }
};

// ── SUBMIT SPONSOR FORM (SEND REQUEST) ────────────
async function submitNewSponsor(e) {
  e.preventDefault();

  const sponsor_name = document.getElementById('sponsorNameInput').value.trim();
  const company_name = document.getElementById('companyNameInput').value.trim();
  const contact_person = document.getElementById('contactPersonInput').value.trim();
  const email = document.getElementById('emailInput').value.trim();
  const phone = document.getElementById('phoneInput').value.trim();
  const investment_amount = parseFloat(document.getElementById('investmentAmountInput').value);
  const event_id = document.getElementById('eventSelectInput').value;
  const investment_purpose = document.getElementById('investmentPurposeInput').value.trim();

  if (!company_name && !sponsor_name) {
    showToast('Company or Sponsor Name is required.', 'error');
    return;
  }
  if (!contact_person || !email) {
    showToast('Contact person and email are required.', 'error');
    return;
  }
  if (!investment_amount || investment_amount <= 0) {
    showToast('Please specify a valid investment amount.', 'error');
    return;
  }
  if (!event_id) {
    showToast('Please select a target event.', 'error');
    return;
  }

  const submitBtn = document.getElementById('submitNewSponsorBtn');

  try {
    submitBtn.disabled = true;
    submitBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
      <span>Sending Request...</span>
    `;

    const payload = {
      sponsor_name,
      company_name,
      contact_person,
      email,
      phone,
      investment_amount,
      event_id: parseInt(event_id, 10),
      investment_purpose
    };

    const res = await fetch('/api/sponsors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const result = await res.json();
    if (res.ok && result.success) {
      newSponsorForm.reset();
      closeModal(newSponsorModal);
      showToast(`Sponsorship request from ${company_name} sent successfully! Status: Pending.`, 'success');
      await loadSponsors();
      await loadStats();
      checkUnreadNotifs();
    } else {
      showToast(result.error || 'Failed to submit proposal', 'error');
    }
  } catch (err) {
    showToast('Network error: ' + err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
      <span>Send Request</span>
    `;
  }
}

// ── EVENT LISTENERS SETUP ────────────────────────
function setupEventListeners() {
  // Status Tab filters
  document.querySelectorAll('.status-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.status-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentFilterStatus = tab.getAttribute('data-status');
      loadSponsors();
    });
  });

  // Search input with debounce
  let searchTimer;
  sponsorSearchInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentSearchTerm = e.target.value.trim();
      loadSponsors();
    }, 250);
  });

  // Event dropdown filter
  eventFilterSelect?.addEventListener('change', (e) => {
    currentEventFilter = e.target.value;
    loadSponsors();
  });

  // Refresh button
  refreshSponsorsBtn?.addEventListener('click', () => {
    loadSponsors();
    loadStats();
    showToast('Sponsor ledger refreshed.');
  });

  // Topbar search filter
  document.getElementById('topSearchInput')?.addEventListener('input', (e) => {
    if (sponsorSearchInput) {
      sponsorSearchInput.value = e.target.value;
      currentSearchTerm = e.target.value.trim();
      loadSponsors();
    }
  });

  // Topbar notification bell -> direct to notifications.html
  document.getElementById('notifBtn')?.addEventListener('click', () => {
    window.location.href = 'notifications.html';
  });

  // Open New Sponsor Modal
  openNewSponsorModalBtn?.addEventListener('click', () => {
    newSponsorForm.reset();
    openModal(newSponsorModal);
  });

  // Close modals
  closeDetailsModalBtn?.addEventListener('click', () => closeModal(sponsorDetailsModal));
  closeDetailsBtn?.addEventListener('click', () => closeModal(sponsorDetailsModal));

  closeConfirmModalBtn?.addEventListener('click', () => closeModal(confirmActionModal));
  cancelConfirmBtn?.addEventListener('click', () => closeModal(confirmActionModal));
  executeConfirmBtn?.addEventListener('click', executeAction);

  closeNewSponsorModalBtn?.addEventListener('click', () => closeModal(newSponsorModal));
  cancelNewSponsorBtn?.addEventListener('click', () => closeModal(newSponsorModal));
  newSponsorForm?.addEventListener('submit', submitNewSponsor);

  // Close modal on click outside
  [sponsorDetailsModal, confirmActionModal, newSponsorModal].forEach(modal => {
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });
}

// Modal Helpers
function openModal(modal) {
  if (!modal) return;
  modal.style.display = 'flex';
  setTimeout(() => modal.classList.add('active'), 10);
  modal.setAttribute('aria-hidden', 'false');
}

function closeModal(modal) {
  if (!modal) return;
  modal.classList.remove('active');
  setTimeout(() => {
    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
  }, 200);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
