// ── BOKEH PARTICLES ──────────────────────────
(function () {
  const container = document.getElementById('bokehContainer');
  if (!container) return;
  const warmColors = ['rgba(255,170,40,', 'rgba(255,120,20,', 'rgba(200,90,10,'];
  const coolColors = ['rgba(40,100,255,', 'rgba(80,160,255,'];
  for (let i = 0; i < 40; i++) {
    const dot = document.createElement('div');
    dot.className = 'bokeh-dot';
    const isWarm = Math.random() > 0.5;
    const palette = isWarm ? warmColors : coolColors;
    const color = palette[Math.floor(Math.random() * palette.length)];
    const size = Math.random() * 10 + 3;
    const opacity = Math.random() * 0.45 + 0.08;
    const duration = Math.random() * 12 + 8;
    const delay = Math.random() * 16;
    dot.style.cssText = `
      width:${size}px; height:${size}px;
      left:${Math.random()*100}%; top:${Math.random()*100}%;
      background:radial-gradient(circle,${color}${opacity}) 0%,${color}0) 100%);
      animation-duration:${duration}s; animation-delay:${delay}s;
      filter:blur(${Math.random()*3+1}px);
    `;
    container.appendChild(dot);
  }
})();

// ── DATE ─────────────────────────────────────
(function () {
  const el = document.getElementById('currentDate');
  if (!el) return;
  const now = new Date();
  const days  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const months= ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  el.textContent = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
})();

// ── ANIMATED STAT COUNTERS ───────────────────
function animateCounter(el, target, duration = 1200) {
  let start = 0, startTime = null;
  function step(ts) {
    if (!startTime) startTime = ts;
    const progress = Math.min((ts - startTime) / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(ease * target);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

document.querySelectorAll('.stat-value').forEach(el => {
  animateCounter(el, parseInt(el.dataset.target, 10));
});

// ── CIRCULAR PROGRESS ANIMATE ────────────────
function animateCircle(id, pct, circumference = 201) {
  const el = document.getElementById(id);
  if (!el) return;
  const offset = circumference - (pct / 100) * circumference;
  // start fully hidden
  el.style.strokeDashoffset = circumference;
  setTimeout(() => {
    el.style.transition = 'stroke-dashoffset 1.3s cubic-bezier(0.4,0,0.2,1)';
    el.style.strokeDashoffset = offset;
  }, 400);
}
animateCircle('circVenue', 85);
animateCircle('circResource', 72);

// ── BAR ANIMATION ────────────────────────────
(function () {
  const bars = document.querySelectorAll('.bar');
  bars.forEach(bar => {
    const finalH = bar.style.height;
    bar.style.height = '0%';
    setTimeout(() => { bar.style.height = finalH; }, 300);
  });
})();

// ── NAV ACTIVE ───────────────────────────────
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', function (e) {
    if (this.classList.contains('nav-soon') || this.id === 'nav-settings') return;
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    this.classList.add('active');
  });
});

// ── QUICK CARD BUTTONS ───────────────────────
document.querySelectorAll('.qc-arrow').forEach((btn, i) => {
  const labels = ['Events Management', 'Venues Management', 'Resource Allocation', 'Schedule View'];
  btn.addEventListener('click', () => showToast(`Opening ${labels[i] || 'page'}…`));
});

// ── USER PILL ────────────────────────────────
document.getElementById('userPill')?.addEventListener('click', () => {
  showToast('Profile menu: Hima Vardhan (Organizer)');
});

// ── QUICK CARD NAVIGATION ────────────────────
document.getElementById('qc-events')?.addEventListener('click', () => { window.location.href = 'events.html'; });
document.getElementById('qc-venues')?.addEventListener('click', () => { window.location.href = 'venues.html'; });
document.getElementById('qc-resources')?.addEventListener('click', () => { window.location.href = 'resources.html'; });
document.getElementById('qc-schedule')?.addEventListener('click', () => { window.location.href = 'scheduling.html'; });
document.getElementById('viewAllEventsLink')?.addEventListener('click', (e) => { e.preventDefault(); window.location.href = 'events.html'; });
document.getElementById('createEventBtn')?.addEventListener('click', () => { window.location.href = 'events.html?create=1'; });

// ── NOTIFICATION ─────────────────────────────
document.getElementById('notifBtn')?.addEventListener('click', () => {
  window.location.href = 'notifications.html';
});

// ── DYNAMIC BACKEND METRICS & USER PROFILE ───
async function loadDashboardBackend() {
  // 1. Sync User Profile (Welcome header & Topbar)
  try {
    let currentUser = null;
    const localUser = localStorage.getItem('eventsphere_user');
    if (localUser) {
      try { currentUser = JSON.parse(localUser); } catch(e){}
    }

    const authRes = await fetch('/api/auth/me');
    if (authRes.ok) {
      const authData = await authRes.json();
      if (authData.user) {
        currentUser = authData.user;
        localStorage.setItem('eventsphere_user', JSON.stringify(currentUser));
      }
    }

    if (currentUser && currentUser.role) {
      const r = currentUser.role.toLowerCase();
      if (r === 'vendor') {
        window.location.replace('vendor-dashboard.html');
        return;
      }
      if (r === 'attendee') {
        window.location.replace('attendee-home.html');
        return;
      }
    }

    if (currentUser && currentUser.name) {
      // Update "Welcome back, {Name}" in page body
      const welcomeName = document.querySelector('.welcome-title .text-blue');
      if (welcomeName) welcomeName.textContent = currentUser.name;

      // Update Topbar Profile Pill
      const userNameEl = document.querySelector('.user-name');
      const userRoleEl = document.querySelector('.user-role');
      const userAvatarEl = document.querySelector('.user-avatar');

      if (userNameEl) userNameEl.textContent = currentUser.name;
      if (userRoleEl) userRoleEl.textContent = (currentUser.role || 'Organizer').charAt(0).toUpperCase() + (currentUser.role || 'Organizer').slice(1);
      if (userAvatarEl) userAvatarEl.textContent = currentUser.name.charAt(0).toUpperCase();
    }
  } catch (err) {
    console.warn('User profile sync deferred:', err);
  }

  // 2. Load Dashboard Statistics
  try {
    const res = await fetch('/api/dashboard/stats');
    if (!res.ok) return;
    const data = await res.json();

    const evCard = document.querySelector('#stat-events .stat-value');
    const venCard = document.querySelector('#stat-venues .stat-value');
    const resCard = document.querySelector('#stat-resources .stat-value');
    const attCard = document.querySelector('#stat-attendees .stat-value');

    if (evCard) animateCounter(evCard, data.total_events);
    if (venCard) animateCounter(venCard, data.total_venues);
    if (resCard) animateCounter(resCard, data.total_resources);
    if (attCard) animateCounter(attCard, data.total_attendees);

    // Render Real-Time Analytics Charts
    renderDashboardCharts(data);

    // Update upcoming events list if provided
    if (data.upcoming_events && data.upcoming_events.length > 0) {
      const listEl = document.querySelector('.event-list');
      if (listEl) {
        listEl.innerHTML = data.upcoming_events.slice(0, 3).map(ev => `
          <div class="event-row" onclick="window.location.href='events.html'" style="cursor: pointer;">
            <div class="event-thumb tech-thumb"></div>
            <div class="event-details">
              <span class="event-name">${ev.name}</span>
              <span class="event-time">${ev.event_date} • ${ev.start_time}</span>
              <span class="event-place">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                ${ev.venue_name}
              </span>
            </div>
            <span class="event-badge badge-${ev.status.toLowerCase()}">${ev.status}</span>
          </div>
        `).join('');
      }
    }

    // Update activities list if provided
    if (data.recent_activities && data.recent_activities.length > 0) {
      const actEl = document.querySelector('.activity-list');
      if (actEl) {
        actEl.innerHTML = data.recent_activities.map(act => `
          <div class="activity-row">
            <div class="activity-icon ${act.icon_type || 'ai-blue'}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </div>
            <div class="activity-info">
              <span class="activity-title">${act.title}</span>
              <span class="activity-sub">${act.subtitle || ''}</span>
            </div>
            <span class="activity-time">Just now</span>
          </div>
        `).join('');
      }
    }
  } catch (err) {
    console.warn('Dashboard backend sync deferred:', err);
  }
}
loadDashboardBackend();

// ── TOAST ─────────────────────────────────────
function showToast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ── BAR CHART HOVER TOOLTIP ──────────────────
document.querySelectorAll('.bar').forEach(bar => {
  bar.title = `Events: ${bar.dataset.val}`;
  bar.addEventListener('mouseenter', function () {
    this.style.filter = 'brightness(1.5)';
  });
  bar.addEventListener('mouseleave', function () {
    this.style.filter = '';
  });
});

// ═════════════════════════════════════════════════════════════════════════
// SPONSORSHIP REQUESTS (ADMIN / ORGANIZER DASHBOARD CONTROLLER)
// ═════════════════════════════════════════════════════════════════════════
let dashSponsors = [];
let pendingDashSponsor = null;
let pendingDashActionType = null;

function formatCurrency(amount) {
  const num = parseFloat(amount || 0);
  return '₹' + num.toLocaleString('en-IN');
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) {
    return dateStr;
  }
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

async function loadDashboardSponsors() {
  const tbody = document.getElementById('dashSponsorsTableBody');
  const badge = document.getElementById('dashPendingBadge');
  if (!tbody) return;

  try {
    const res = await fetch('/api/sponsors');
    if (!res.ok) throw new Error('Failed to fetch sponsors');
    const data = await res.json();
    dashSponsors = data.sponsors || [];

    const pendingCount = dashSponsors.filter(s => (s.status || '').toLowerCase() === 'pending').length;
    if (badge) {
      badge.textContent = `${pendingCount} Pending`;
    }

    if (dashSponsors.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding:30px; color:rgba(148,163,184,0.7);">
            No sponsorship requests found. Click <strong>+ Submit Sponsor Request</strong> to create one.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = dashSponsors.map(s => {
      const statusClass = (s.status || 'Pending').toLowerCase();
      const isPending = statusClass === 'pending';
      const isApproved = statusClass === 'approved';
      const isRejected = statusClass === 'rejected';

      return `
        <tr data-id="${s.id}">
          <td>
            <div style="font-weight:700; color:#f8fafc;">${escapeHtml(s.company_name || s.sponsor_name)}</div>
            <div style="font-size:0.78rem; color:rgba(148,163,184,0.8);">${escapeHtml(s.sponsor_name || '')}</div>
          </td>
          <td>
            <div style="font-weight:600; color:#e2e8f0;">${escapeHtml(s.contact_person || '—')}</div>
            <div style="font-size:0.75rem; color:rgba(148,163,184,0.7);">${escapeHtml(s.email || '')}${s.phone ? ` • ${escapeHtml(s.phone)}` : ''}</div>
          </td>
          <td>
            <span class="event-cell-tag" style="display:inline-block; padding:2px 8px; border-radius:6px; background:rgba(59,130,246,0.12); color:#93c5fd; border:1px solid rgba(59,130,246,0.25); font-size:0.75rem; font-weight:600;">
              ${escapeHtml(s.event_title || 'General')}
            </span>
          </td>
          <td>
            <div style="font-size:0.95rem; font-weight:800; color:#38bdf8;">${formatCurrency(s.investment_amount)}</div>
            <div style="font-size:0.72rem; color:rgba(148,163,184,0.7); max-width:180px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(s.investment_purpose || 'General sponsorship')}</div>
          </td>
          <td>
            <span class="status-badge ${statusClass}">
              ${escapeHtml(s.status || 'Pending')}
            </span>
          </td>
          <td style="text-align: right;">
            <div class="table-actions" style="display:flex; align-items:center; justify-content:flex-end; gap:6px;">
              <!-- Option 1: Accept -->
              ${!isApproved ? `
                <button class="btn-action-sm btn-accept" onclick="promptDashSponsorAction(${s.id}, 'approve')" title="Accept – Approve the sponsorship request" style="padding:5px 10px; font-size:0.75rem;">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                  <span>Accept</span>
                </button>
              ` : ''}

              <!-- Option 2: Pending -->
              ${!isPending ? `
                <button class="btn-action-sm btn-pending" onclick="promptDashSponsorAction(${s.id}, 'pending')" title="Pending – Keep the request under review" style="padding:5px 10px; font-size:0.75rem;">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  <span>Pending</span>
                </button>
              ` : ''}

              <!-- Option 3: Reject -->
              ${!isRejected ? `
                <button class="btn-action-sm btn-reject" onclick="promptDashSponsorAction(${s.id}, 'reject')" title="Reject – Decline the sponsorship request" style="padding:5px 10px; font-size:0.75rem;">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  <span>Reject</span>
                </button>
              ` : ''}

              <a href="sponsors.html?id=${s.id}" class="btn-action-sm btn-details" title="View Full Details in Sponsors Hub" style="padding:5px 10px; font-size:0.75rem; text-decoration:none;">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <span>Details</span>
              </a>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  } catch (e) {
    console.error('Failed to load dashboard sponsors:', e);
  }
}

// Prompt Action Dialog
window.promptDashSponsorAction = function(sponsorId, actionType) {
  const sponsor = dashSponsors.find(s => s.id === sponsorId);
  if (!sponsor) return;

  pendingDashSponsor = sponsor;
  pendingDashActionType = actionType;

  const modal = document.getElementById('confirmActionModal');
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
    messageEl.innerHTML = `Are you sure you want to <strong>ACCEPT</strong> this sponsorship request? The status will update to <strong>Approved</strong>.`;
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

  if (modal) {
    modal.style.display = 'flex';
    setTimeout(() => modal.classList.add('active'), 10);
  }
};

async function executeDashAction() {
  if (!pendingDashSponsor || !pendingDashActionType) return;
  const sponsorId = pendingDashSponsor.id;
  let endpoint = `/api/sponsors/${sponsorId}/approve`;
  if (pendingDashActionType === 'pending') {
    endpoint = `/api/sponsors/${sponsorId}/pending`;
  } else if (pendingDashActionType === 'reject') {
    endpoint = `/api/sponsors/${sponsorId}/reject`;
  }

  const btn = document.getElementById('executeConfirmBtn');
  const modal = document.getElementById('confirmActionModal');

  try {
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Processing...';
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const result = await res.json();
    if (res.ok && result.success) {
      if (modal) {
        modal.classList.remove('active');
        setTimeout(() => modal.style.display = 'none', 200);
      }
      showToast(`Sponsorship request status updated to ${pendingDashActionType.toUpperCase()}!`);
      await loadDashboardSponsors();
    } else {
      showToast(result.error || 'Failed to update sponsorship status');
    }
  } catch (e) {
    showToast('Network error: ' + e.message);
  } finally {
    if (btn) btn.disabled = false;
    pendingDashSponsor = null;
    pendingDashActionType = null;
  }
}

// Load events for modal
async function loadEventsForDashModal() {
  const sel = document.getElementById('eventSelectInput');
  if (!sel) return;
  try {
    const res = await fetch('/api/events');
    if (res.ok) {
      const events = await res.json();
      sel.innerHTML = '<option value="">-- Select Event --</option>';
      events.forEach(e => {
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = `${e.title} (${e.event_date || 'TBD'})`;
        sel.appendChild(opt);
      });
    }
  } catch (e) {}
}

// Setup Dashboard Sponsor Listeners
document.addEventListener('DOMContentLoaded', () => {
  loadDashboardSponsors();
  loadEventsForDashModal();

  const openModalBtn = document.getElementById('dashOpenSponsorModalBtn');
  const newModal = document.getElementById('newSponsorModal');
  const closeNewBtn = document.getElementById('closeNewSponsorModalBtn');
  const cancelNewBtn = document.getElementById('cancelNewSponsorBtn');
  const newForm = document.getElementById('newSponsorForm');

  const confirmModal = document.getElementById('confirmActionModal');
  const closeConfirmBtn = document.getElementById('closeConfirmModalBtn');
  const cancelConfirmBtn = document.getElementById('cancelConfirmBtn');
  const executeConfirmBtn = document.getElementById('executeConfirmBtn');

  openModalBtn?.addEventListener('click', () => {
    newForm?.reset();
    if (newModal) {
      newModal.style.display = 'flex';
      setTimeout(() => newModal.classList.add('active'), 10);
    }
  });

  const closeM = (m) => {
    if (!m) return;
    m.classList.remove('active');
    setTimeout(() => m.style.display = 'none', 200);
  };

  closeNewBtn?.addEventListener('click', () => closeM(newModal));
  cancelNewBtn?.addEventListener('click', () => closeM(newModal));
  closeConfirmBtn?.addEventListener('click', () => closeM(confirmModal));
  cancelConfirmBtn?.addEventListener('click', () => closeM(confirmModal));
  executeConfirmBtn?.addEventListener('click', executeDashAction);

  [newModal, confirmModal].forEach(m => {
    m?.addEventListener('click', (e) => {
      if (e.target === m) closeM(m);
    });
  });

  newForm?.addEventListener('submit', async (e) => {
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
      showToast('Company or Sponsor Name is required.');
      return;
    }
    if (!contact_person || !email) {
      showToast('Contact person and email are required.');
      return;
    }
    if (!investment_amount || investment_amount <= 0) {
      showToast('Please specify a valid investment amount.');
      return;
    }
    if (!event_id) {
      showToast('Please select a target event.');
      return;
    }

    const submitBtn = document.getElementById('submitNewSponsorBtn');
    try {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
          <span>Sending Request...</span>
        `;
      }

      const res = await fetch('/api/sponsors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sponsor_name, company_name, contact_person, email, phone,
          investment_amount, event_id: parseInt(event_id, 10), investment_purpose
        })
      });

      const result = await res.json();
      if (res.ok && result.success) {
        newForm.reset();
        closeM(newModal);
        showToast(`Sponsorship request from ${company_name} sent successfully! Status: Pending.`);
        await loadDashboardSponsors();
      } else {
        showToast(result.error || 'Failed to submit request');
      }
    } catch (err) {
      showToast('Network error: ' + err.message);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          <span>Send Request</span>
        `;
      }
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// REAL-TIME DASHBOARD CHARTS (Event Statistics, Budget Utilization, Event Categories)
// ═══════════════════════════════════════════════════════════════════════════
let dashCharts = { eventStats: null, budgetPie: null, categoryPie: null };

function renderDashboardCharts(data) {
  if (typeof Chart === 'undefined') return;

  const palette = ['#1685FF', '#34D399', '#A78BFA', '#FBBF24', '#F87171', '#2DD4BF', '#EC4899'];

  // A. Event Statistics (Bar Chart)
  const evCtx = document.getElementById('dashEventStatsChart')?.getContext('2d');
  if (evCtx) {
    if (dashCharts.eventStats) dashCharts.eventStats.destroy();
    const stats = data.event_stats || [];
    dashCharts.eventStats = new Chart(evCtx, {
      type: 'bar',
      data: {
        labels: stats.length ? stats.map(s => s.status) : ['No Events'],
        datasets: [{
          label: 'Events',
          data: stats.length ? stats.map(s => s.count) : [0],
          backgroundColor: 'rgba(22, 133, 255, 0.75)',
          borderColor: '#1685FF',
          borderWidth: 1,
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1, color: '#94A3B8', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.06)' } },
          x: { ticks: { color: '#CBD5E1', font: { size: 10 } }, grid: { display: false } }
        }
      }
    });
  }

  // B. Budget Utilization (Pie Chart)
  const budCtx = document.getElementById('dashBudgetPieChart')?.getContext('2d');
  if (budCtx) {
    if (dashCharts.budgetPie) dashCharts.budgetPie.destroy();
    const bud = data.budget_utilization || { total_spent: 0, remaining: 0, total_budget: 0 };
    const hasBudget = (bud.total_spent > 0 || bud.remaining > 0);
    dashCharts.budgetPie = new Chart(budCtx, {
      type: 'pie',
      data: {
        labels: hasBudget ? ['Spent', 'Remaining'] : ['No Budget'],
        datasets: [{
          data: hasBudget ? [bud.total_spent, bud.remaining] : [1],
          backgroundColor: hasBudget ? ['#F87171', '#1685FF'] : ['rgba(255,255,255,0.1)'],
          borderColor: '#080D18',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#CBD5E1', boxWidth: 10, font: { size: 10 } } }
        }
      }
    });
  }

  // C. Event Categories (Pie Chart - only actual categories with events)
  const catCtx = document.getElementById('dashCategoryPieChart')?.getContext('2d');
  if (catCtx) {
    if (dashCharts.categoryPie) dashCharts.categoryPie.destroy();
    const cats = (data.event_categories || []).filter(c => c.count > 0);
    dashCharts.categoryPie = new Chart(catCtx, {
      type: 'pie',
      data: {
        labels: cats.length ? cats.map(c => c.category) : ['No Events'],
        datasets: [{
          data: cats.length ? cats.map(c => c.count) : [1],
          backgroundColor: cats.length ? cats.map((_, i) => palette[i % palette.length]) : ['rgba(255,255,255,0.1)'],
          borderColor: '#080D18',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#CBD5E1', boxWidth: 10, font: { size: 10 } } }
        }
      }
    });
  }
}

