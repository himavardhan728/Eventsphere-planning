/**
 * =====================================================================
 * EventSphere – vendor-dashboard.js
 * Dedicated Vendor Partner Dashboard Script
 * =====================================================================
 */

let currentVendor = null;
let currentWorks = [];
let currentNotifications = [];
let currentTab = 'works';
let activeFilter = 'all';

// ── BOKEH BACKGROUND GENERATOR ───────────────────────────────────────
(function generateBokeh() {
  const container = document.getElementById('bokehContainer');
  if (!container) return;
  const colors = ['rgba(56, 189, 248,', 'rgba(139, 92, 246,', 'rgba(16, 185, 129,', 'rgba(245, 158, 11,'];
  for (let i = 0; i < 28; i++) {
    const dot = document.createElement('div');
    dot.className = 'bokeh-dot';
    const c = colors[Math.floor(Math.random() * colors.length)];
    const sz = Math.random() * 8 + 4;
    const op = Math.random() * 0.35 + 0.08;
    const dur = Math.random() * 10 + 6;
    const del = Math.random() * 8;
    dot.style.cssText = `
      width: ${sz}px; height: ${sz}px;
      left: ${Math.random() * 100}%; top: ${Math.random() * 100}%;
      background: radial-gradient(circle, ${c}${op}) 0%, ${c}0) 100%);
      animation-duration: ${dur}s; animation-delay: ${del}s;
      filter: blur(${Math.random() * 2 + 1}px);
    `;
    container.appendChild(dot);
  }
})();

// ── INITIALIZATION ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await verifySessionAndRole();
  await loadDashboardData();
  setupEventListeners();
});

// ── SESSION & ROLE VERIFICATION ──────────────────────────────────────
async function verifySessionAndRole() {
  try {
    let user = null;
    const local = localStorage.getItem('eventsphere_user');
    if (local) {
      try { user = JSON.parse(local); } catch(e){}
    }

    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      if (data.user) {
        user = data.user;
        localStorage.setItem('eventsphere_user', JSON.stringify(user));
      }
    }

    if (!user) {
      // If unauthenticated, redirect to sign in
      window.location.replace('index.html?role=vendor');
      return;
    }

    // Role Guard: Only vendors belong on this dashboard
    const role = (user.role || '').toLowerCase();
    if (role === 'attendee') {
      window.location.replace('attendee-home.html');
      return;
    } else if (role === 'organizer' || role === 'admin') {
      window.location.replace('dashboard.html');
      return;
    }

    // Update Topbar
    const displayName = user.company_name || user.name || 'Vendor Partner';
    const initial = displayName.trim().charAt(0).toUpperCase();
    document.getElementById('topbarDisplayName').textContent = displayName;
    document.getElementById('topbarAvatar').textContent = initial;
    document.getElementById('heroVendorName').textContent = displayName;
  } catch (err) {
    console.error('Session verification error:', err);
  }
}

// ── TAB SWITCHING ────────────────────────────────────────────────────
function switchVendorTab(tabId) {
  currentTab = tabId;
  document.querySelectorAll('.dashboard-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-tab-btn').forEach(b => b.classList.remove('active'));

  const targetPane = document.getElementById(`pane-${tabId}`);
  if (targetPane) targetPane.classList.add('active');

  const targetBtn = document.querySelector(`.nav-tab-btn[data-tab="${tabId}"]`);
  if (targetBtn) targetBtn.classList.add('active');

  // Close user dropdown if open
  closeUserDropdown();
}

// ── LOAD ALL DATA ────────────────────────────────────────────────────
async function loadDashboardData() {
  await Promise.all([
    loadProfile(),
    loadAssignedWorks(),
    loadNotifications()
  ]);
}

// ── 1. LOAD PROFILE & METRICS ────────────────────────────────────────
async function loadProfile() {
  try {
    const res = await fetch('/api/vendor-dashboard/profile');
    if (!res.ok) return;
    const data = await res.json();
    if (!data.success) return;

    currentVendor = data.vendor || {};
    const user = data.user || {};
    const stats = data.stats || {};

    const compName = currentVendor.company_name || user.name || 'Vendor Partner';
    const contactPerson = currentVendor.contact_person || user.name || 'Vendor Lead';
    const email = currentVendor.contact_email || user.email || '--';
    const phone = currentVendor.contact_phone || user.phone || '--';
    const service = currentVendor.service_type || 'Event Services';
    const vendorId = currentVendor.id ? `VND-${String(currentVendor.id).padStart(4, '0')}` : '--';
    const joined = formatDate(currentVendor.created_at || user.created_at);

    // Header & Greeting
    document.getElementById('topbarDisplayName').textContent = compName;
    document.getElementById('heroVendorName').textContent = compName;
    document.getElementById('heroVendorSub').textContent = `Operating as ${service} • Partner ID: ${vendorId}`;
    document.getElementById('topbarAvatar').textContent = compName.charAt(0).toUpperCase();

    // KPI Metrics
    document.getElementById('metricAssignedWorks').textContent = stats.total_assigned_works || 0;
    document.getElementById('metricActiveContracts').textContent = stats.active_contracts || 0;
    document.getElementById('metricCompletedWorks').textContent = stats.completed_works || 0;
    document.getElementById('metricTotalValue').textContent = formatCurrency(stats.total_contract_value || 0);

    // Nav Badges
    document.getElementById('badgeWorksCount').textContent = stats.total_assigned_works || 0;
    const notifCount = stats.unread_notifications || 0;
    const notifBadge = document.getElementById('badgeNotifsCount');
    const bellDot = document.getElementById('bellBadgeDot');
    if (notifCount > 0) {
      notifBadge.textContent = notifCount;
      notifBadge.style.display = 'inline-block';
      if (bellDot) bellDot.classList.add('active');
    } else {
      notifBadge.style.display = 'none';
      if (bellDot) bellDot.classList.remove('active');
    }

    // Profile Pane Fields
    document.getElementById('profAvatar').textContent = compName.charAt(0).toUpperCase();
    document.getElementById('profCompanyName').textContent = compName;
    document.getElementById('profServiceTag').textContent = service;
    document.getElementById('profStatusBadge').textContent = currentVendor.status || 'Active';
    document.getElementById('profContactPerson').textContent = contactPerson;
    document.getElementById('profContactEmail').textContent = email;
    document.getElementById('profContactPhone').textContent = phone;
    document.getElementById('profServiceType').textContent = service;
    document.getElementById('profVendorId').textContent = vendorId;
    document.getElementById('profJoinedDate').textContent = joined;

    // Fill Edit Form Modal
    document.getElementById('editCompanyName').value = currentVendor.company_name || '';
    document.getElementById('editContactPerson').value = currentVendor.contact_person || '';
    document.getElementById('editContactPhone').value = currentVendor.contact_phone || '';
    if (document.getElementById('editServiceType')) {
      document.getElementById('editServiceType').value = currentVendor.service_type || 'Event Services';
    }
  } catch (err) {
    console.error('Failed to load vendor profile:', err);
  }
}

// ── 2. LOAD ASSIGNED WORKS ───────────────────────────────────────────
async function loadAssignedWorks() {
  try {
    const res = await fetch('/api/vendor-dashboard/assigned-works');
    if (!res.ok) return;
    const data = await res.json();
    if (!data.success) return;

    currentWorks = data.works || [];
    renderAssignedWorks();
  } catch (err) {
    console.error('Failed to load assigned works:', err);
  }
}

function renderAssignedWorks() {
  const container = document.getElementById('assignedWorksList');
  if (!container) return;

  const query = (document.getElementById('searchWorksInput')?.value || '').toLowerCase().trim();

  let filtered = currentWorks.filter(w => {
    const matchFilter = (activeFilter === 'all') ||
      (activeFilter === 'contracted' && (w.assignment_status === 'Contracted' || w.contract_status === 'Active')) ||
      (activeFilter === 'pending' && w.assignment_status === 'Pending') ||
      (activeFilter === 'completed' && w.assignment_status === 'Completed');

    const matchQuery = !query ||
      (w.event_title && w.event_title.toLowerCase().includes(query)) ||
      (w.service_provided && w.service_provided.toLowerCase().includes(query)) ||
      (w.venue_name && w.venue_name.toLowerCase().includes(query)) ||
      (w.contract_number && w.contract_number.toLowerCase().includes(query));

    return matchFilter && matchQuery;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state-box">
        <div class="empty-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </div>
        <h3 class="empty-title">No assigned works found</h3>
        <p class="empty-desc">
          ${query ? 'No tasks or contracts match your search filter.' : 'When the Admin or Organizer assigns you to an event, your work assignments and contract scopes will appear here automatically.'}
        </p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(w => {
    const status = w.assignment_status || 'Contracted';
    const statusClass = `status-${status.toLowerCase()}`;
    const contractPill = w.contract_number
      ? `<span class="service-pill-tag" style="background:rgba(139, 92, 246, 0.15); border-color:rgba(139, 92, 246, 0.3); color:#c4b5fd;">Contract: ${w.contract_number}</span>`
      : '';

    return `
      <div class="work-card">
        <div>
          <div class="work-card-head">
            <div class="work-title-wrap">
              <div class="event-category-badge">${w.event_category || 'Event Assignment'}</div>
              <h3 class="work-event-title">${escapeHtml(w.event_title || 'General Term Service')}</h3>
            </div>
            <span class="status-badge ${statusClass}">${status}</span>
          </div>

          <div class="work-scope-box">
            <div class="scope-label">Service &amp; Work Scope:</div>
            <div class="scope-text">${escapeHtml(w.service_provided || 'General service delivery')}</div>
          </div>

          <div class="work-details-list">
            <div class="work-detail-item">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              <span><strong>Event Date:</strong> ${formatDate(w.event_date)} ${w.start_time ? `(${w.start_time} - ${w.end_time || '18:00'})` : ''}</span>
            </div>
            <div class="work-detail-item">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              <span><strong>Venue:</strong> ${escapeHtml(w.venue_name || 'Designated Venue')}${w.venue_address ? ` (${escapeHtml(w.venue_address)})` : ''}</span>
            </div>
            ${contractPill ? `<div class="work-detail-item">${contractPill}</div>` : ''}
          </div>
        </div>

        <div class="work-card-foot">
          <div class="cost-highlight">
            <span class="cost-lbl">Compensation</span>
            <span class="cost-val">${formatCurrency(w.cost)}</span>
          </div>
          <div class="card-actions-row">
            <button type="button" class="btn-details" onclick="openWorkDetails('${w.assignment_id}')">
              Details
            </button>
            <select class="status-select-btn" onchange="handleStatusChange('${w.assignment_id}', this.value)">
              <option value="Contracted" ${status === 'Contracted' ? 'selected' : ''}>Contracted</option>
              <option value="Pending" ${status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="Completed" ${status === 'Completed' ? 'selected' : ''}>Completed</option>
              <option value="Cancelled" ${status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ── 3. UPDATE WORK STATUS ────────────────────────────────────────────
async function handleStatusChange(assignmentId, newStatus) {
  try {
    const res = await fetch(`/api/vendor-dashboard/assigned-works/${assignmentId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
    const data = await res.json();
    if (data.success) {
      showToastNotice(`Status updated to "${newStatus}"`);
      await loadAssignedWorks();
      await loadProfile();
    } else {
      showToastNotice(data.error || 'Failed to update status');
      await loadAssignedWorks();
    }
  } catch (err) {
    showToastNotice('Network error updating status');
  }
}

// ── 4. OPEN WORK DETAILS MODAL ───────────────────────────────────────
function openWorkDetails(assignmentId) {
  const work = currentWorks.find(w => String(w.assignment_id) === String(assignmentId));
  if (!work) return;

  document.getElementById('mdlWorkTitle').textContent = work.event_title || 'Work Assignment Details';

  const modalBody = document.getElementById('mdlWorkBody');
  modalBody.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:16px;">
      <div style="background:rgba(255,255,255,0.04); border-radius:12px; padding:16px; border:1px solid rgba(255,255,255,0.08);">
        <div style="font-size:0.75rem; color:#38bdf8; font-weight:700; text-transform:uppercase; margin-bottom:4px;">EVENT INFORMATION</div>
        <h4 style="font-size:1.15rem; color:#fff; font-weight:700; margin-bottom:6px;">${escapeHtml(work.event_title)}</h4>
        <p style="font-size:0.85rem; color:#94a3b8; line-height:1.45; margin-bottom:12px;">${escapeHtml(work.event_description || 'No detailed event overview provided.')}</p>
        
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:0.8rem; color:#cbd5e1;">
          <div><strong>Date:</strong> ${formatDate(work.event_date)}</div>
          <div><strong>Hours:</strong> ${work.start_time || '09:00'} - ${work.end_time || '18:00'}</div>
          <div><strong>Venue:</strong> ${escapeHtml(work.venue_name || 'Designated Site')}</div>
          <div><strong>Location:</strong> ${escapeHtml(work.venue_address || 'Main Campus')}</div>
        </div>
      </div>

      <div style="background:rgba(255,255,255,0.04); border-radius:12px; padding:16px; border:1px solid rgba(255,255,255,0.08);">
        <div style="font-size:0.75rem; color:#a78bfa; font-weight:700; text-transform:uppercase; margin-bottom:4px;">SERVICE SCOPE &amp; CONTRACT</div>
        <div style="font-size:0.9rem; color:#f8fafc; font-weight:600; margin-bottom:8px;">${escapeHtml(work.service_provided)}</div>
        ${work.service_agreements ? `<p style="font-size:0.82rem; color:#94a3b8; line-height:1.4; margin-bottom:10px;">${escapeHtml(work.service_agreements)}</p>` : ''}
        
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:0.8rem; color:#cbd5e1; padding-top:10px; border-top:1px solid rgba(255,255,255,0.08);">
          <div><strong>Contract #:</strong> <span style="color:#38bdf8; font-family:monospace;">${work.contract_number || 'Direct Assignment'}</span></div>
          <div><strong>Payment Terms:</strong> ${work.payment_terms || 'Standard 30 Days'}</div>
          <div><strong>Agreed Cost:</strong> <span style="color:#4ade80; font-weight:700;">${formatCurrency(work.cost)}</span></div>
          <div><strong>Work Status:</strong> <span style="color:#fbbf24; font-weight:700;">${work.assignment_status || 'Contracted'}</span></div>
        </div>
      </div>

      <div style="background:rgba(56, 189, 248, 0.08); border-radius:12px; padding:12px 16px; border:1px solid rgba(56, 189, 248, 0.2); font-size:0.82rem; color:#cbd5e1;">
        <strong>Organizer In-Charge:</strong> ${escapeHtml(work.organizer_name || 'EventSphere Team')} 
        ${work.organizer_email ? `(<a href="mailto:${work.organizer_email}" style="color:#38bdf8; text-decoration:none;">${work.organizer_email}</a>)` : ''}
      </div>
    </div>
  `;

  document.getElementById('workDetailsModal').classList.add('open');
}

// ── 5. LOAD NOTIFICATIONS ────────────────────────────────────────────
async function loadNotifications() {
  try {
    const res = await fetch('/api/vendor-dashboard/notifications');
    if (!res.ok) return;
    const data = await res.json();
    if (!data.success) return;

    currentNotifications = data.notifications || [];
    renderNotifications();
  } catch (err) {
    console.error('Failed to load vendor notifications:', err);
  }
}

function renderNotifications() {
  const container = document.getElementById('vendorNotifsList');
  if (!container) return;

  if (currentNotifications.length === 0) {
    container.innerHTML = `
      <div class="empty-state-box">
        <div class="empty-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        </div>
        <h3 class="empty-title">All caught up!</h3>
        <p class="empty-desc">You don't have any notifications or assignment alerts at the moment.</p>
      </div>
    `;
    return;
  }

  const icons = {
    assignment: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>`,
    contract_update: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    schedule_change: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    payment_reminder: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
    general: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
  };

  container.innerHTML = currentNotifications.map(n => {
    const isUnread = !n.is_read;
    const type = n.type || 'general';
    const typeClass = `notif-${type}`;
    const icon = icons[type] || icons.general;

    return `
      <div class="notif-card ${isUnread ? 'unread' : ''}" onclick="markNotificationRead(${n.id})">
        <div class="notif-type-icon ${typeClass}">
          ${icon}
        </div>
        <div class="notif-content-wrap">
          <div class="notif-header">
            <span class="notif-title">${escapeHtml(n.title)}</span>
            <span class="notif-time">${formatDate(n.created_at)}</span>
          </div>
          <p class="notif-message">${escapeHtml(n.message)}</p>
        </div>
      </div>
    `;
  }).join('');
}

async function markNotificationRead(notifId) {
  try {
    await fetch(`/api/vendor-dashboard/notifications/${notifId}/read`, { method: 'POST' });
    const n = currentNotifications.find(item => item.id === notifId);
    if (n) n.is_read = 1;
    renderNotifications();
    await loadProfile();
  } catch (e) {
    console.error(e);
  }
}

async function markAllNotificationsRead() {
  try {
    await fetch('/api/vendor-dashboard/notifications/mark-read', { method: 'POST' });
    currentNotifications.forEach(n => n.is_read = 1);
    renderNotifications();
    await loadProfile();
    showToastNotice('All notifications marked as read.');
  } catch (e) {
    showToastNotice('Failed to mark notifications read.');
  }
}

// ── 6. EDIT PROFILE ──────────────────────────────────────────────────
async function handleEditProfileSubmit(e) {
  e.preventDefault();
  const company_name = document.getElementById('editCompanyName').value.trim();
  const contact_person = document.getElementById('editContactPerson').value.trim();
  const service_type = document.getElementById('editServiceType').value;
  const contact_phone = document.getElementById('editContactPhone').value.trim();

  if (!company_name || !contact_person) {
    showToastNotice('Company and contact person name are required.');
    return;
  }

  try {
    const res = await fetch('/api/vendor-dashboard/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company_name,
        contact_person,
        service_type,
        contact_phone
      })
    });
    const data = await res.json();
    if (data.success) {
      showToastNotice('Vendor profile updated successfully!');
      closeModal('editProfileModal');
      await loadProfile();
    } else {
      showToastNotice(data.error || 'Failed to update profile.');
    }
  } catch (err) {
    showToastNotice('Network error updating profile.');
  }
}

// ── 7. EVENT LISTENERS ───────────────────────────────────────────────
function setupEventListeners() {
  // Navigation Tabs
  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchVendorTab(btn.dataset.tab));
  });

  // Topbar Profile Menu Toggle
  const profilePill = document.getElementById('vendorProfilePill');
  const dropdown = document.getElementById('vendorDropdownMenu');
  profilePill?.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdown?.classList.toggle('open');
  });

  document.addEventListener('click', () => {
    closeUserDropdown();
  });

  // Bell button jumps to notifications tab
  document.getElementById('notifBellBtn')?.addEventListener('click', () => {
    switchVendorTab('notifications');
  });

  // Refresh button
  document.getElementById('refreshDashboardBtn')?.addEventListener('click', async () => {
    showToastNotice('Refreshing vendor dashboard...');
    await loadDashboardData();
  });

  // Filter Pills (Assigned Works)
  document.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      renderAssignedWorks();
    });
  });

  // Search input (Assigned Works)
  document.getElementById('searchWorksInput')?.addEventListener('input', () => {
    renderAssignedWorks();
  });

  // Mark all read button
  document.getElementById('markAllReadBtn')?.addEventListener('click', markAllNotificationsRead);

  // Edit Profile Modal
  document.getElementById('openEditProfileBtn')?.addEventListener('click', () => {
    document.getElementById('editProfileModal')?.classList.add('open');
  });
  document.getElementById('closeEditProfileBtn')?.addEventListener('click', () => closeModal('editProfileModal'));
  document.getElementById('cancelEditProfileBtn')?.addEventListener('click', () => closeModal('editProfileModal'));
  document.getElementById('editProfileForm')?.addEventListener('submit', handleEditProfileSubmit);

  // Work Details Modal close
  document.getElementById('closeWorkDetailsBtn')?.addEventListener('click', () => closeModal('workDetailsModal'));
  document.getElementById('closeWorkDetailsFooterBtn')?.addEventListener('click', () => closeModal('workDetailsModal'));

  // Sign out
  document.getElementById('vendorLogoutBtn')?.addEventListener('click', handleLogout);
}

function closeUserDropdown() {
  document.getElementById('vendorDropdownMenu')?.classList.remove('open');
}

function closeModal(modalId) {
  document.getElementById(modalId)?.classList.remove('open');
}

async function handleLogout() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch (e) {}
  localStorage.removeItem('eventsphere_user');
  window.location.replace('index.html');
}

// ── UTILITIES ────────────────────────────────────────────────────────
function formatCurrency(amount) {
  const num = parseFloat(amount) || 0;
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function formatDate(dateStr) {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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

function showToastNotice(msg) {
  const existing = document.querySelector('.toast-notice');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast-notice';
  toast.textContent = msg;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3200);
}

