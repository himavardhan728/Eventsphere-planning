/**
 * =====================================================================
 * EventSphere – attendees.js
 * Milestone 2: Attendee Registration, Digital Ticketing & Attendance
 * =====================================================================
 */

let attendeesList = [];
let eventsList = [];
let currentFilterEventId = '';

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

// ── INITIAL DATA LOAD ────────────────────────────────────────────────
async function loadEvents() {
  try {
    const res = await fetch('/api/events');
    eventsList = await res.json();
    populateEventDropdowns();
  } catch (e) {
    console.error('Failed to load events:', e);
  }
}

function populateEventDropdowns() {
  const filterSelect = document.getElementById('eventFilterSelect');
  const regSelect = document.getElementById('regEventSelect');
  const editSelect = document.getElementById('editEventSelect');

  const options = eventsList.map(e => `<option value="${e.id}">${e.title} (${formatDate(e.event_date)})</option>`).join('');

  if (filterSelect) {
    filterSelect.innerHTML = `<option value="">All Scheduled Events</option>` + options;
  }
  if (regSelect) {
    regSelect.innerHTML = `<option value="">Choose Event...</option>` + options;
    regSelect.addEventListener('change', () => {
      const selected = eventsList.find(e => String(e.id) === String(regSelect.value));
      const dateInput = document.getElementById('regEventDate');
      if (selected && dateInput) {
        dateInput.value = selected.event_date || '';
      }
    });
  }
  if (editSelect) {
    editSelect.innerHTML = `<option value="">Choose Event...</option>` + options;
    editSelect.addEventListener('change', () => {
      const selected = eventsList.find(e => String(e.id) === String(editSelect.value));
      const dateInput = document.getElementById('editEventDate');
      if (selected && dateInput && !dateInput.value) {
        dateInput.value = selected.event_date || '';
      }
    });
  }
}

async function loadAttendees() {
  try {
    const url = currentFilterEventId ? `/api/attendees?event_id=${currentFilterEventId}` : '/api/attendees';
    const res = await fetch(url);
    attendeesList = await res.json();
    renderAttendeesTable(attendeesList);
    renderCategoryBreakdown(attendeesList);
  } catch (e) {
    console.error('Failed to load attendees:', e);
    showToast('Could not fetch attendees records.', 'error');
  }
}

async function loadAttendanceStats() {
  try {
    const url = currentFilterEventId ? `/api/attendance/stats?event_id=${currentFilterEventId}` : '/api/attendance/stats';
    const res = await fetch(url);
    const data = await res.json();
    if (data.success) {
      renderStats(data.stats);
    }
  } catch (e) {
    console.error('Failed to load attendance stats:', e);
  }
}

// ── RENDER STATS COUNTERS ───────────────────────────────────────────
function renderStats(s) {
  if (!s) return;
  document.getElementById('statTotalRegistered').textContent = s.total_registered || 0;
  document.getElementById('statPresent').textContent = s.present || 0;
  document.getElementById('statAbsent').textContent = s.absent || 0;
  document.getElementById('statCancelled').textContent = s.cancelled || 0;
  document.getElementById('statPercentage').textContent = `${s.attendance_percentage || 0}%`;
}

// ── RENDER 6-TIER CATEGORY BREAKDOWN ────────────────────────────────
function renderCategoryBreakdown(list) {
  const container = document.getElementById('categoryPillsGrid');
  if (!container) return;

  const categories = ['VIP', 'Guest', 'Speaker', 'Sponsor', 'Volunteer', 'General'];
  const counts = { VIP: 0, Guest: 0, Speaker: 0, Sponsor: 0, Volunteer: 0, General: 0 };

  list.forEach(item => {
    const cat = item.ticket_type || 'General';
    if (counts[cat] !== undefined) {
      counts[cat]++;
    } else {
      counts['General']++;
    }
  });

  const catColors = {
    VIP: '#fbbf24',
    Guest: '#60a5fa',
    Speaker: '#c084fc',
    Sponsor: '#38bdf8',
    Volunteer: '#2dd4bf',
    General: '#cbd5e1'
  };

  container.innerHTML = categories.map(c => `
    <div class="cat-box">
      <span class="cat-box-name" style="color: ${catColors[c]};">${c}</span>
      <span class="cat-box-count">${counts[c]}</span>
    </div>
  `).join('');
}

// ── RENDER ATTENDEES TABLE ──────────────────────────────────────────
function renderAttendeesTable(list) {
  const tbody = document.getElementById('attendeesTableBody');
  if (!tbody) return;

  if (!list || list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center py-4">No attendee registrations found for selected filter.</td></tr>`;
    return;
  }

  let html = '';
  list.forEach(a => {
    const isCancelled = a.registration_status === 'Cancelled' || a.ticket_status === 'Cancelled';
    const isPresent = a.attendance_status === 'Present';

    const tktStatusClass = isCancelled ? 'status-cancelled' : isPresent ? 'status-used' : 'status-active';
    const tktStatusText = isCancelled ? 'Cancelled' : isPresent ? 'Checked In' : 'Active';

    const attStatusClass = isCancelled ? 'status-cancelled' : isPresent ? 'status-present' : 'status-absent';
    const attStatusText = isCancelled ? 'Cancelled' : isPresent ? 'Present' : 'Absent';

    const catClass = `cat-${(a.ticket_type || 'general').toLowerCase()}`;

    html += `
      <tr>
        <td>
          <span style="font-family: monospace; font-weight: 700; color: #38bdf8;">${a.ticket_number || '--'}</span>
        </td>
        <td>
          <div style="font-weight: 700; color: #f8fafc;">${a.name}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">${a.phone || ''} • ${a.email}</div>
          ${a.organization ? `<div style="font-size: 0.7rem; color: #94a3b8;">${a.organization}</div>` : ''}
        </td>
        <td>
          <span style="font-size: 0.8rem; color: #cbd5e1;">${a.gender || 'Not Specified'}</span>
        </td>
        <td>
          <span class="cat-tag ${catClass}">${a.ticket_type || 'General'}</span>
        </td>
        <td>
          <div style="font-weight: 600;">${a.event_title || 'N/A'}</div>
        </td>
        <td>
          <div style="font-size: 0.8rem; color: #f8fafc; font-weight: 500;">${formatDate(a.event_date)}</div>
        </td>
        <td><span class="status-badge ${tktStatusClass}">${tktStatusText}</span></td>
        <td>
          <span class="status-badge ${attStatusClass}">${attStatusText}</span>
          ${a.check_in_time ? `<div style="font-size: 0.68rem; color: #94a3b8; margin-top: 2px;">${a.check_in_time}</div>` : ''}
        </td>
        <td>
          <div class="table-action-btns">
            ${a.ticket_number ? `
              <button type="button" class="icon-action-btn" onclick="window.viewDigitalTicket('${a.ticket_number}')" title="View Digital Ticket">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                <span>Ticket</span>
              </button>
            ` : ''}
            <button type="button" class="icon-action-btn" onclick="window.openEditAttendeeModal(${a.registration_id || a.id})" title="Edit Attendee Details (Admin/Organizer)">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              <span>Edit</span>
            </button>
            ${!isCancelled ? `
              <button type="button" class="icon-action-btn btn-cancel" onclick="window.cancelRegistration(${a.registration_id || a.id})" title="Cancel Registration">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                <span>Cancel</span>
              </button>
            ` : ''}
            <button type="button" class="icon-action-btn btn-delete" onclick="window.deleteRegistration(${a.registration_id || a.id})" title="Delete Attendee (Admin/Organizer)">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              <span>Delete</span>
            </button>
          </div>
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

// ── DIRECT CHECK-IN SUBMISSION ──────────────────────────────────────
async function performCheckin(token) {
  const feedbackBox = document.getElementById('checkinFeedbackBox');
  const title = document.getElementById('feedbackTitle');
  const msg = document.getElementById('feedbackMsg');
  const meta = document.getElementById('feedbackMeta');

  feedbackBox.style.display = 'flex';
  feedbackBox.className = 'checkin-feedback-box';

  try {
    const res = await fetch('/api/attendance/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: token,
        event_id: currentFilterEventId || null,
        method: 'MANUAL_OR_QR'
      })
    });
    const data = await res.json();

    if (data.success) {
      feedbackBox.classList.add('feedback-success');
      title.textContent = 'Check-In Approved!';
      msg.textContent = data.message;
      meta.textContent = `Ticket: ${data.attendance.ticket_number} • Tier: ${data.attendance.ticket_type} • Checked in at: ${data.attendance.check_in_time}`;
      showToast(data.message, 'success');
      loadAttendees();
      loadAttendanceStats();
    } else {
      const isDuplicate = res.status === 409 || (data.error && data.error.includes('DUPLICATE'));
      feedbackBox.classList.add(isDuplicate ? 'feedback-warning' : 'feedback-error');
      title.textContent = isDuplicate ? 'Duplicate Check-In Detected' : 'Check-In Rejected';
      msg.textContent = data.error || 'Check-in validation failed.';
      meta.textContent = `Token submitted: ${token}`;
      showToast(data.error || 'Check-in rejected', 'error');
    }
  } catch (err) {
    feedbackBox.classList.add('feedback-error');
    title.textContent = 'Network Error';
    msg.textContent = 'Could not communicate with the verification server.';
    meta.textContent = '';
  }
}

// ── VIEW DIGITAL TICKET ─────────────────────────────────────────────
async function viewDigitalTicket(ticketNumber) {
  try {
    const res = await fetch(`/api/tickets/${ticketNumber}`);
    const data = await res.json();
    if (!data.success) {
      showToast(data.error || 'Could not load ticket', 'error');
      return;
    }
    const t = data.ticket;

    document.getElementById('dtEventTitle').textContent = t.event_title;
    document.getElementById('dtAttendeeName').textContent = t.attendee_name;
    document.getElementById('dtTicketNumber').textContent = t.ticket_number;
    const cat = (t.ticket_type || 'General').toUpperCase();
    document.getElementById('dtCategoryBadge').textContent = cat;
    if (document.getElementById('dtCategoryText')) {
      document.getElementById('dtCategoryText').textContent = t.ticket_type || 'General';
    }
    if (document.getElementById('dtGender')) {
      document.getElementById('dtGender').textContent = t.gender || 'Not Specified';
    }
    document.getElementById('dtEventDateTime').textContent = `${formatDate(t.event_date)} • ${t.start_time || '09:00'}`;
    document.getElementById('dtVenueName').textContent = `${t.venue_name || 'Main Auditorium'} (${t.venue_location || 'Campus'})`;
    document.getElementById('dtQrImage').src = t.qr_image;
    document.getElementById('dtQrToken').textContent = t.qr_token;

    const isCancelled = t.ticket_status === 'Cancelled' || t.registration_status === 'Cancelled';
    const isPresent = t.attendance_status === 'Present';

    const statusEl = document.getElementById('dtTicketStatus');
    if (isCancelled) {
      statusEl.textContent = 'CANCELLED • INVALID';
      statusEl.style.color = '#f87171';
    } else if (isPresent) {
      statusEl.textContent = 'ATTENDED • CHECKED IN';
      statusEl.style.color = '#38bdf8';
    } else {
      statusEl.textContent = 'ACTIVE • AUTHORIZED';
      statusEl.style.color = '#4ade80';
    }

    openModal('ticketModal');
  } catch (err) {
    showToast('Failed to retrieve ticket', 'error');
  }
}

// ── OPEN EDIT ATTENDEE MODAL ───────────────────────────────────────
function openEditAttendeeModal(regId) {
  const numId = Number(regId);
  const item = attendeesList.find(a => Number(a.registration_id) === numId || Number(a.id) === numId);
  if (!item) {
    showToast('Attendee record not found.', 'error');
    return;
  }

  const effectiveRegId = item.registration_id || item.id;
  document.getElementById('editRegId').value = effectiveRegId;
  document.getElementById('editName').value = item.name || '';
  document.getElementById('editEmail').value = item.email || '';
  document.getElementById('editPhone').value = item.phone || '';
  if (document.getElementById('editGender')) {
    document.getElementById('editGender').value = item.gender || 'Male';
  }
  document.getElementById('editOrg').value = item.organization || '';
  document.getElementById('editEventSelect').value = item.event_id || '';
  if (document.getElementById('editEventDate')) {
    document.getElementById('editEventDate').value = item.event_date || '';
  }
  document.getElementById('editCategorySelect').value = item.ticket_type || 'VIP';

  openModal('editAttendeeModal');
}

// ── IN-APP CONFIRMATION MODAL HELPER ─────────────────────────────
let pendingConfirmCallback = null;

function showConfirmDialog({ title, message, icon, confirmText, confirmColor, onConfirm }) {
  const modal = document.getElementById('confirmActionModal');
  if (!modal) {
    if (confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }
  document.getElementById('confirmModalTitle').textContent = title || 'Confirm Action';
  document.getElementById('confirmModalDesc').textContent = message || 'Are you sure you want to proceed?';
  document.getElementById('confirmModalIcon').textContent = icon || '⚠️';
  const confirmBtn = document.getElementById('confirmModalConfirmBtn');
  confirmBtn.textContent = confirmText || 'Yes, Proceed';
  confirmBtn.style.background = confirmColor || '#ef4444';

  pendingConfirmCallback = onConfirm;
  openModal('confirmActionModal');
}

document.getElementById('confirmModalCancelBtn')?.addEventListener('click', () => {
  pendingConfirmCallback = null;
  closeModal('confirmActionModal');
});

document.getElementById('confirmModalConfirmBtn')?.addEventListener('click', () => {
  const cb = pendingConfirmCallback;
  pendingConfirmCallback = null;
  closeModal('confirmActionModal');
  if (cb) cb();
});

// ── DELETE ATTENDEE REGISTRATION ───────────────────────────────────
async function deleteRegistration(regId) {
  const numId = Number(regId);
  const item = attendeesList.find(a => Number(a.registration_id) === numId || Number(a.id) === numId);
  const name = item ? item.name : 'this attendee';
  const effectiveRegId = item ? (item.registration_id || item.id) : numId;

  showConfirmDialog({
    title: 'Delete Attendee Record',
    message: `Are you sure you want to PERMANENTLY DELETE ${name}? This will remove their registration, digital ticket, and attendance records.`,
    icon: '🗑️',
    confirmText: 'Delete Permanently',
    confirmColor: '#dc2626',
    onConfirm: async () => {
      try {
        const res = await fetch(`/api/registrations/${effectiveRegId}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.success) {
          showToast(data.message, 'success');
          await loadAttendees();
          await loadAttendanceStats();
        } else {
          showToast(data.error || 'Failed to delete attendee.', 'error');
        }
      } catch (err) {
        showToast('Network error deleting attendee.', 'error');
      }
    }
  });
}

// ── CANCEL REGISTRATION ─────────────────────────────────────────────
async function cancelRegistration(regId) {
  const numId = Number(regId);
  const item = attendeesList.find(a => Number(a.registration_id) === numId || Number(a.id) === numId);
  const effectiveRegId = item ? (item.registration_id || item.id) : numId;
  const name = item ? item.name : 'this attendee';

  showConfirmDialog({
    title: 'Cancel Registration',
    message: `Are you sure you want to cancel the registration for ${name}? The associated digital ticket and QR token will be permanently marked as cancelled.`,
    icon: '🚫',
    confirmText: 'Cancel Registration',
    confirmColor: '#ea580c',
    onConfirm: async () => {
      try {
        const res = await fetch(`/api/registrations/${effectiveRegId}/cancel`, { method: 'POST' });
        const data = await res.json();
        if (data.success) {
          showToast(data.message, 'success');
          await loadAttendees();
          await loadAttendanceStats();
        } else {
          showToast(data.error || 'Failed to cancel registration', 'error');
        }
      } catch (err) {
        showToast('Network error cancelling registration', 'error');
      }
    }
  });
}

// Explicit window bindings so inline onclicks in HTML table rows never fail
window.viewDigitalTicket = viewDigitalTicket;
window.openEditAttendeeModal = openEditAttendeeModal;
window.deleteRegistration = deleteRegistration;
window.cancelRegistration = cancelRegistration;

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
function exportAttendeesCSV() {
  if (!attendeesList || attendeesList.length === 0) {
    showToast('No attendees available to export.');
    return;
  }

  let csv = "data:text/csv;charset=utf-8,";
  csv += "Ticket Number,Full Name,Email,Phone,Organization,Category,Event Title,Event Date,Registration Status,Attendance Status,Check-In Time\r\n";

  attendeesList.forEach(a => {
    csv += `"${a.ticket_number || ''}","${a.name}","${a.email}","${a.phone || ''}","${a.organization || ''}","${a.ticket_type || 'General'}","${a.event_title || ''}","${a.event_date || ''}","${a.registration_status || ''}","${a.attendance_status || 'Absent'}","${a.check_in_time || ''}"\r\n`;
  });

  const encoded = encodeURI(csv);
  const link = document.createElement("a");
  link.setAttribute("href", encoded);
  link.setAttribute("download", `eventsphere_attendees_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  showToast('Exported attendee directory to CSV.');
}

// ── EVENT LISTENERS ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadEvents();
  loadAttendees();
  loadAttendanceStats();

  // Filter Select
  document.getElementById('eventFilterSelect')?.addEventListener('change', (e) => {
    currentFilterEventId = e.target.value;
    loadAttendees();
    loadAttendanceStats();
  });

  // Table Search Filter
  document.getElementById('attendeeTableSearch')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#attendeesTableBody tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  // Direct Check-in form
  document.getElementById('quickCheckinForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('checkinTokenInput');
    const val = input.value.trim();
    if (!val) return;
    performCheckin(val);
    input.value = '';
  });

  // Modals
  document.getElementById('openRegModalBtn')?.addEventListener('click', () => openModal('registrationModal'));
  document.getElementById('closeRegModalBtn')?.addEventListener('click', () => closeModal('registrationModal'));
  document.getElementById('cancelRegBtn')?.addEventListener('click', () => closeModal('registrationModal'));

  document.getElementById('closeTicketModalBtn')?.addEventListener('click', () => closeModal('ticketModal'));
  document.getElementById('doneTicketBtn')?.addEventListener('click', () => closeModal('ticketModal'));

  // Edit Attendee Modal controls
  document.getElementById('closeEditModalBtn')?.addEventListener('click', () => closeModal('editAttendeeModal'));
  document.getElementById('cancelEditBtn')?.addEventListener('click', () => closeModal('editAttendeeModal'));

  document.getElementById('attendeeEditForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const regId = document.getElementById('editRegId').value;
    const payload = {
      name: document.getElementById('editName').value.trim(),
      email: document.getElementById('editEmail').value.trim(),
      phone: document.getElementById('editPhone').value.trim(),
      gender: document.getElementById('editGender')?.value || 'Male',
      organization: document.getElementById('editOrg').value.trim(),
      event_id: parseInt(document.getElementById('editEventSelect').value, 10),
      event_date: document.getElementById('editEventDate')?.value || '',
      category: document.getElementById('editCategorySelect').value
    };

    try {
      const res = await fetch(`/api/registrations/${regId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, 'success');
        closeModal('editAttendeeModal');
        loadAttendees();
        loadAttendanceStats();
      } else {
        showToast(data.error || 'Update failed.', 'error');
      }
    } catch (err) {
      showToast('Network error updating attendee.', 'error');
    }
  });

  document.getElementById('printTicketBtn')?.addEventListener('click', () => {
    window.print();
  });

  document.getElementById('downloadTicketBtn')?.addEventListener('click', () => {
    // Generate styled downloadable receipt HTML / trigger print to PDF
    window.print();
  });

  document.getElementById('exportAttendeesCsvBtn')?.addEventListener('click', exportAttendeesCSV);

  // Privileged Attendee Creation Submit (Admin / Organizer Mode)
  document.getElementById('attendeeRegisterForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById('regName').value.trim(),
      email: document.getElementById('regEmail').value.trim(),
      phone: document.getElementById('regPhone').value.trim(),
      gender: document.getElementById('regGender')?.value || 'Male',
      event_id: parseInt(document.getElementById('regEventSelect').value, 10),
      event_date: document.getElementById('regEventDate')?.value || '',
      category: document.getElementById('regCategorySelect').value,
      organization: document.getElementById('regOrg').value.trim(),
      is_admin_mode: true
    };

    try {
      const res = await fetch('/api/attendees/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        showToast('Privileged attendee created successfully! Showing digital ticket.', 'success');
        closeModal('registrationModal');
        document.getElementById('attendeeRegisterForm').reset();
        loadAttendees();
        loadAttendanceStats();
        // Automatically open the new digital ticket
        if (data.ticket && data.ticket.ticket_number) {
          viewDigitalTicket(data.ticket.ticket_number);
        }
      } else {
        showToast(data.error || 'Registration failed.', 'error');
      }
    } catch (err) {
      showToast('Network error submitting registration.', 'error');
    }
  });

  // Topbar search filter
  document.getElementById('topSearchInput')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#attendeesTableBody tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  // URL param deep-linking
  const urlParams = new URLSearchParams(window.location.search);
  const attId = urlParams.get('id');
  if (attId) {
    setTimeout(() => {
      const row = document.querySelector(`tr[data-reg-id="${attId}"]`) || document.querySelector(`tr[data-id="${attId}"]`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.style.outline = '2px solid #1685FF';
        row.style.background = 'rgba(22, 133, 255, 0.15)';
      }
    }, 500);
  }

  // Notifications bell
  document.getElementById('notifBtn')?.addEventListener('click', () => {
    window.location.href = 'notifications.html';
  });
});
