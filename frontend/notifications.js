/**
 * EVENTSPHERE – notifications.js
 * Notifications Center Controller
 * Manages central activity history, read/unread states, mark-all-read,
 * category filters, search, and intelligent click-through navigation.
 */

// Global State
let allNotifications = [];
let currentStatusFilter = 'all';
let currentModuleFilter = 'all';
let currentSearchTerm = '';

// ── DOM ELEMENTS ─────────────────────────────────
const notifsList = document.getElementById('notifsList');
const notifSearchInput = document.getElementById('notifSearchInput');
const moduleFilterSelect = document.getElementById('moduleFilterSelect');
const refreshNotifsBtn = document.getElementById('refreshNotifsBtn');
const markAllReadBtn = document.getElementById('markAllReadBtn');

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
    border: 1px solid ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#1685FF'};
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    border-radius: 12px;
    color: #f8fafc;
    font-size: 0.88rem;
    font-weight: 500;
    margin-bottom: 10px;
    animation: fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    backdrop-filter: blur(16px);
  `;

  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
  toast.innerHTML = `<span style="font-weight:700; color:${type === 'success' ? '#34d399' : type === 'error' ? '#f87171' : '#60a5fa'};">${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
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

// ── FORMATTERS ───────────────────────────────────
function formatTimestamp(dateStr) {
  if (!dateStr) return 'Recent';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;

    // Time difference for relative display
    const now = new Date();
    const diffMs = now - d;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    let relTime = '';
    if (diffDay > 3) {
      relTime = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
    } else if (diffDay >= 1) {
      relTime = `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
    } else if (diffHr >= 1) {
      relTime = `${diffHr} hr${diffHr > 1 ? 's' : ''} ago`;
    } else if (diffMin >= 1) {
      relTime = `${diffMin} min ago`;
    } else {
      relTime = 'Just now';
    }

    const fullDate = d.toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    return `${relTime} • ${fullDate}`;
  } catch (e) {
    return dateStr;
  }
}

// ── INITIAL LOAD ─────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initBokeh();
  setupEventListeners();
  await loadCurrentUser();
  await loadNotifications();
  await loadStats();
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

// ── LOAD NOTIFICATIONS ───────────────────────────
async function loadNotifications() {
  try {
    let url = `/api/notifications?limit=100&`;
    if (currentStatusFilter && currentStatusFilter !== 'all') {
      url += `status=${encodeURIComponent(currentStatusFilter)}&`;
    }
    if (currentModuleFilter && currentModuleFilter !== 'all') {
      url += `module=${encodeURIComponent(currentModuleFilter)}&`;
    }
    if (currentSearchTerm) {
      url += `q=${encodeURIComponent(currentSearchTerm)}&`;
    }

    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch notifications');
    const data = await res.json();

    allNotifications = data.notifications || [];
    renderNotifications(allNotifications);
  } catch (err) {
    console.error('Error loading notifications:', err);
    notifsList.innerHTML = `
      <div class="notif-loading-card glass-panel">
        <div style="font-size:1.5rem; margin-bottom:8px;">⚠</div>
        <div style="color:#f87171; font-weight:600;">Failed to load notification history</div>
        <div style="font-size:0.8rem; margin-top:4px;">${err.message}</div>
      </div>
    `;
  }
}

// Load Stats
async function loadStats() {
  try {
    const res = await fetch('/api/notifications/stats');
    if (!res.ok) return;
    const data = await res.json();
    const stats = data.stats || {};

    const totalEl = document.getElementById('kpiTotalNotifs');
    const unreadEl = document.getElementById('kpiUnreadNotifs');
    const readEl = document.getElementById('kpiReadNotifs');
    const countAllEl = document.getElementById('countAll');
    const countUnreadEl = document.getElementById('countUnread');
    const countReadEl = document.getElementById('countRead');
    const dot = document.getElementById('notifDot');

    if (totalEl) totalEl.textContent = stats.total || 0;
    if (unreadEl) unreadEl.textContent = stats.unread || 0;
    if (readEl) readEl.textContent = stats.read || 0;

    if (countAllEl) countAllEl.textContent = stats.total || 0;
    if (countUnreadEl) countUnreadEl.textContent = stats.unread || 0;
    if (countReadEl) countReadEl.textContent = stats.read || 0;

    if (dot) {
      dot.style.display = (stats.unread || 0) > 0 ? 'block' : 'none';
    }
  } catch (e) {
    console.error('Failed to load stats', e);
  }
}

// ── GET CATEGORY ICON & BADGE ────────────────────
function getCategoryMeta(module, type, title) {
  const mod = (module || '').toLowerCase();
  const t = (type || '').toLowerCase();
  const tit = (title || '').toLowerCase();

  if (mod === 'sponsors' || t.includes('sponsor') || tit.includes('sponsor')) {
    return {
      module: 'sponsors',
      tagText: 'Sponsors',
      tagClass: 'tag-sponsors',
      iconBoxClass: 'icon-box-purple',
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>',
      navHint: 'Open Sponsor in Sponsors Hub →'
    };
  }

  if (mod === 'events' || t.includes('event') || tit.includes('event')) {
    return {
      module: 'events',
      tagText: 'Events',
      tagClass: 'tag-events',
      iconBoxClass: 'icon-box-blue',
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
      navHint: 'View Event in Events Hub →'
    };
  }

  if (mod === 'venues' || t.includes('venue') || tit.includes('venue')) {
    return {
      module: 'venues',
      tagText: 'Venues',
      tagClass: 'tag-venues',
      iconBoxClass: 'icon-box-teal',
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>',
      navHint: 'Open Venue in Venues Hub →'
    };
  }

  if (mod === 'resources' || t.includes('resource') || tit.includes('resource')) {
    return {
      module: 'resources',
      tagText: 'Resources',
      tagClass: 'tag-resources',
      iconBoxClass: 'icon-box-orange',
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>',
      navHint: 'View Inventory in Resources →'
    };
  }

  if (mod === 'attendees' || t.includes('attendee') || tit.includes('attendee') || tit.includes('ticket')) {
    return {
      module: 'attendees',
      tagText: 'Attendees',
      tagClass: 'tag-attendees',
      iconBoxClass: 'icon-box-green',
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      navHint: 'View Attendee in Attendees Hub →'
    };
  }

  if (mod === 'vendors' || t.includes('vendor') || t.includes('contract') || tit.includes('vendor') || tit.includes('contract')) {
    return {
      module: 'vendors',
      tagText: 'Vendors',
      tagClass: 'tag-vendors',
      iconBoxClass: 'icon-box-orange',
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
      navHint: 'Open Vendor Ledger →'
    };
  }

  if (mod === 'scheduling' || t.includes('scheduling') || tit.includes('scheduling') || tit.includes('conflict')) {
    return {
      module: 'scheduling',
      tagText: 'Scheduling',
      tagClass: 'tag-scheduling',
      iconBoxClass: 'icon-box-rose',
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
      navHint: 'Open Master Calendar →'
    };
  }

  // Fallback General
  return {
    module: 'dashboard',
    tagText: 'System',
    tagClass: 'tag-events',
    iconBoxClass: 'icon-box-blue',
    iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    navHint: 'Open Dashboard →'
  };
}

// ── RENDER NOTIFICATIONS ─────────────────────────
function renderNotifications(notifs) {
  if (!notifs || notifs.length === 0) {
    notifsList.innerHTML = `
      <div class="notif-loading-card glass-panel">
        <div style="font-size:2rem; margin-bottom:10px; color:rgba(148,163,184,0.4);">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        </div>
        <div style="font-weight:700; color:#f1f5f9; font-size:1rem;">No notifications found</div>
        <div style="font-size:0.85rem; color:rgba(148,163,184,0.7); margin-top:4px;">
          All activities and alerts for the selected criteria are caught up.
        </div>
      </div>
    `;
    return;
  }

  notifsList.innerHTML = notifs.map(n => {
    const isUnread = n.is_read === 0 || n.is_read === false;
    const meta = getCategoryMeta(n.related_module, n.notification_type || n.type, n.title);

    return `
      <div class="notif-card ${isUnread ? 'unread' : 'read'}" onclick="handleNotificationClick(${n.id}, '${meta.module}', ${n.related_record_id || 'null'})" data-id="${n.id}">
        
        <div class="notif-icon-box ${meta.iconBoxClass}">
          ${meta.iconSvg}
        </div>

        <div class="notif-content-wrap">
          <div class="notif-top-row">
            <span class="notif-title">${escapeHtml(n.title)}</span>
            <span class="notif-module-tag ${meta.tagClass}">${meta.tagText}</span>
            ${isUnread ? '<span class="notif-unread-dot" title="Unread alert"></span>' : ''}
          </div>

          <div class="notif-message">
            ${escapeHtml(n.message)}
          </div>

          <div class="notif-bottom-row">
            <span>${formatTimestamp(n.created_at)}</span>
            <span>•</span>
            <span class="notif-nav-hint">${meta.navHint}</span>
          </div>
        </div>

        <div class="notif-actions" onclick="event.stopPropagation()">
          <button class="btn-notif-action" onclick="toggleReadState(${n.id}, ${isUnread ? 1 : 0})" title="${isUnread ? 'Mark as read' : 'Mark as unread'}">
            ${isUnread ? 'Mark Read' : 'Mark Unread'}
          </button>
          <button class="btn-notif-action btn-notif-delete" onclick="deleteNotification(${n.id})" title="Delete notification">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>

      </div>
    `;
  }).join('');
}

// ── NOTIFICATION CLICK FUNCTIONALITY (CRITICAL) ──
window.handleNotificationClick = async function(notifId, targetModule, recordId) {
  // 1. Mark as read in SQLite database
  try {
    await fetch(`/api/notifications/${notifId}/read`, { method: 'POST' });
  } catch (e) {
    console.error('Failed to mark notification read on click', e);
  }

  // 2. Navigate directly to corresponding module or record
  let targetUrl = 'dashboard.html';

  switch (targetModule.toLowerCase()) {
    case 'sponsors':
      targetUrl = recordId ? `sponsors.html?id=${recordId}` : 'sponsors.html';
      break;
    case 'events':
      targetUrl = recordId ? `events.html?id=${recordId}&edit=${recordId}` : 'events.html';
      break;
    case 'venues':
      targetUrl = recordId ? `venues.html?id=${recordId}` : 'venues.html';
      break;
    case 'attendees':
      targetUrl = recordId ? `attendees.html?id=${recordId}` : 'attendees.html';
      break;
    case 'vendors':
      targetUrl = recordId ? `vendors.html?id=${recordId}` : 'vendors.html';
      break;
    case 'scheduling':
      targetUrl = 'scheduling.html';
      break;
    case 'reports':
      targetUrl = 'reports.html';
      break;
    default:
      targetUrl = 'dashboard.html';
      break;
  }

  window.location.href = targetUrl;
};

// ── TOGGLE READ / UNREAD ─────────────────────────
window.toggleReadState = async function(notifId, targetState) {
  const endpoint = targetState === 1 
    ? `/api/notifications/${notifId}/read` 
    : `/api/notifications/${notifId}/unread`;

  try {
    const res = await fetch(endpoint, { method: 'POST' });
    if (res.ok) {
      await loadNotifications();
      await loadStats();
      showToast(targetState === 1 ? 'Marked as read' : 'Marked as unread', 'info');
    }
  } catch (e) {
    showToast('Failed to update status: ' + e.message, 'error');
  }
};

// ── DELETE NOTIFICATION ──────────────────────────
window.deleteNotification = async function(notifId) {
  try {
    const res = await fetch(`/api/notifications/${notifId}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Notification deleted', 'info');
      await loadNotifications();
      await loadStats();
    }
  } catch (e) {
    showToast('Failed to delete notification', 'error');
  }
};

// ── MARK ALL AS READ ─────────────────────────────
async function markAllAsRead() {
  try {
    markAllReadBtn.disabled = true;
    markAllReadBtn.textContent = 'Updating...';

    const res = await fetch('/api/notifications/mark-all-read', { method: 'POST' });
    if (res.ok) {
      showToast('All notifications marked as read', 'success');
      await loadNotifications();
      await loadStats();
    } else {
      showToast('Failed to mark all as read', 'error');
    }
  } catch (e) {
    showToast('Network error: ' + e.message, 'error');
  } finally {
    markAllReadBtn.disabled = false;
    markAllReadBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/><polyline points="20 12 9 23 4 18"/></svg>
      <span>Mark All as Read</span>
    `;
  }
}

// ── EVENT LISTENERS SETUP ────────────────────────
function setupEventListeners() {
  // Status tab filters
  document.querySelectorAll('.status-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.status-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentStatusFilter = tab.getAttribute('data-status');
      loadNotifications();
    });
  });

  // Module filter dropdown
  moduleFilterSelect?.addEventListener('change', (e) => {
    currentModuleFilter = e.target.value;
    loadNotifications();
  });

  // Search input with debounce
  let searchTimer;
  notifSearchInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentSearchTerm = e.target.value.trim();
      loadNotifications();
    }, 250);
  });

  // Topbar search input sync
  document.getElementById('topSearchInput')?.addEventListener('input', (e) => {
    if (notifSearchInput) {
      notifSearchInput.value = e.target.value;
      currentSearchTerm = e.target.value.trim();
      loadNotifications();
    }
  });

  // Mark all read button
  markAllReadBtn?.addEventListener('click', markAllAsRead);

  // Refresh button
  refreshNotifsBtn?.addEventListener('click', () => {
    loadNotifications();
    loadStats();
    showToast('Notification feed refreshed.');
  });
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

