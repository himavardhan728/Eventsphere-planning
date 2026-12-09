// ── BOKEH PARTICLES ──────────────────────────
(function () {
  const c = document.getElementById('bokehContainer');
  if (!c) return;
  const warm = ['rgba(255,170,40,','rgba(255,120,20,','rgba(200,90,10,'];
  const cool = ['rgba(40,100,255,','rgba(80,160,255,'];
  for (let i = 0; i < 35; i++) {
    const d = document.createElement('div');
    d.className = 'bokeh-dot';
    const isW = Math.random() > 0.5;
    const col = (isW ? warm : cool)[Math.floor(Math.random() * (isW ? warm.length : cool.length))];
    const sz  = Math.random() * 9 + 3;
    const op  = Math.random() * 0.4 + 0.07;
    const dur = Math.random() * 12 + 7;
    const del = Math.random() * 15;
    d.style.cssText = `width:${sz}px;height:${sz}px;left:${Math.random()*100}%;top:${Math.random()*100}%;
      background:radial-gradient(circle,${col}${op}) 0%,${col}0) 100%);
      animation-duration:${dur}s;animation-delay:${del}s;filter:blur(${Math.random()*3+1}px);`;
    c.appendChild(d);
  }
})();

// ── EVENT DATA ────────────────────────────────
let EVENTS = [];
let currentPage = 1;
const perPage   = 8;
let filteredEvents = [];
let currentEditEventId = null;

// ── STATUS BADGE ──────────────────────────────
function badgeClass(status) {
  return { Confirmed:'sb-confirmed', Planning:'sb-planning', Draft:'sb-draft', Upcoming:'sb-upcoming' }[status] || 'sb-draft';
}

// ── LOAD EVENTS FROM BACKEND ──────────────────
async function loadEventsFromBackend() {
  try {
    const res = await fetch('/api/events');
    if (!res.ok) throw new Error('Failed to fetch events');
    const data = await res.json();
    EVENTS = data.map(e => ({
      id: e.id,
      name: e.title,
      type: e.event_type,
      thumb: e.event_type === 'Cultural' ? 'eth-cultural' : (e.event_type === 'Workshop' ? 'eth-ai' : (e.event_type === 'Hackathon' ? 'eth-hackathon' : 'eth-tech')),
      date: e.event_date ? new Date(e.event_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—',
      raw_date: e.event_date,
      time: `${e.start_time || '9:00 AM'} – ${e.end_time || '5:00 PM'}`,
      venue: e.venue_name || '—',
      attending: Math.round((e.expected_attendees || 0) * 0.7),
      capacity: e.expected_attendees || 100,
      budget: '₹' + (Number(e.budget) || 0).toLocaleString('en-IN'),
      raw_budget: e.budget,
      status: e.status || 'Upcoming',
      description: e.description || '',
      organizer: e.organizer_name || '',
      contact: e.contact_email || '',
      link: e.registration_link || '',
      tags: e.tags || '',
      visibility: e.visibility || 'Public',
      special: e.special_requirements || ''
    }));
    filteredEvents = [...EVENTS];
    updateChips();
    renderTable();
  } catch (err) {
    console.warn('Backend events load deferred:', err);
    updateChips();
    renderTable();
  }
}

function updateChips() {
  const total = EVENTS.length;
  const upcoming = EVENTS.filter(e => e.status === 'Upcoming' || e.status === 'Confirmed').length;
  const ongoing = EVENTS.filter(e => e.status === 'Ongoing' || e.status === 'Planning').length;
  const completed = EVENTS.filter(e => e.status === 'Completed').length;

  const totalEl = document.querySelector('#chip-total .chip-value') || document.querySelector('.chip-blue .chip-value');
  const upEl = document.querySelector('#chip-upcoming .chip-value') || document.querySelector('.chip-teal .chip-value');
  const onEl = document.querySelector('#chip-ongoing .chip-value') || document.querySelector('.chip-orange .chip-value');
  const compEl = document.querySelector('#chip-completed .chip-value') || document.querySelector('.chip-green .chip-value');

  if (totalEl) totalEl.textContent = total;
  if (upEl) upEl.textContent = upcoming;
  if (onEl) onEl.textContent = ongoing;
  if (compEl) compEl.textContent = completed;
}

// ── RENDER TABLE ──────────────────────────────
function renderTable() {
  const tbody = document.getElementById('eventsBody');
  const totalPages = Math.ceil(filteredEvents.length / perPage);
  const start = (currentPage - 1) * perPage;
  const slice = filteredEvents.slice(start, start + perPage);

  if (!tbody) return;

  if (slice.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:32px; color:rgba(180,200,240,0.6);">No events found.</td></tr>`;
    renderPagination(1);
    document.getElementById('pgInfo').textContent = 'Showing 0 events';
    return;
  }

  tbody.innerHTML = slice.map(ev => {
    const pct = ev.capacity > 0 ? Math.round((ev.attending / ev.capacity) * 100) : 0;
    return `
    <tr>
      <td class="th-check"><input type="checkbox" class="table-check row-check" data-id="${ev.id}"/></td>
      <td>
        <div class="td-event-detail">
          <div class="ev-thumb-sm ${ev.thumb}"></div>
          <div class="ev-info">
            <strong>${ev.name}</strong>
            <span>${ev.type}</span>
          </div>
        </div>
      </td>
      <td>
        <div class="td-date">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          ${ev.date}
        </div>
        <div class="td-time">${ev.time}</div>
      </td>
      <td>
        <div class="td-venue">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          ${ev.venue}
        </div>
      </td>
      <td>
        <div class="td-attend">
          <span class="attend-current">${ev.attending}</span><span class="attend-max"> / ${ev.capacity}</span>
        </div>
        <div class="attend-bar"><div class="attend-fill" style="width:${pct}%"></div></div>
      </td>
      <td class="td-budget">${ev.budget}</td>
      <td>
        <span class="status-badge ${badgeClass(ev.status)}">
          <span class="sb-dot"></span>${ev.status}
        </span>
      </td>
      <td>
        <div class="actions-cell">
          <button class="act-btn act-view" title="View" onclick="showToast('Viewing ${ev.name}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="act-btn act-edit" title="Edit" onclick="openEditPanel(${ev.id})">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="act-btn act-delete" title="Delete" onclick="deleteRow(${ev.id})">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
          <button class="act-btn" title="More" onclick="showToast('Event status: ${ev.status}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
          </button>
        </div>
      </td>
    </tr>`;
  }).join('');

  renderPagination(totalPages);
  document.getElementById('pgInfo').textContent =
    `Showing ${start + 1}–${Math.min(start + perPage, filteredEvents.length)} of ${filteredEvents.length} events`;
}

// ── PAGINATION ────────────────────────────────
function renderPagination(totalPages) {
  const container = document.getElementById('pgNumbers');
  container.innerHTML = '';
  for (let i = 1; i <= totalPages; i++) {
    const btn = document.createElement('button');
    btn.className = 'pg-num' + (i === currentPage ? ' active' : '');
    btn.textContent = i;
    btn.addEventListener('click', () => { currentPage = i; renderTable(); });
    container.appendChild(btn);
  }
  document.getElementById('pgPrev').disabled = currentPage === 1;
  document.getElementById('pgNext').disabled = currentPage === totalPages;
}

document.getElementById('pgPrev').addEventListener('click', () => {
  if (currentPage > 1) { currentPage--; renderTable(); }
});
document.getElementById('pgNext').addEventListener('click', () => {
  const totalPages = Math.ceil(filteredEvents.length / perPage);
  if (currentPage < totalPages) { currentPage++; renderTable(); }
});

// ── SEARCH FILTER ─────────────────────────────
document.getElementById('filterSearch').addEventListener('input', function () {
  const q = this.value.toLowerCase();
  filteredEvents = EVENTS.filter(e =>
    e.name.toLowerCase().includes(q) ||
    e.type.toLowerCase().includes(q) ||
    e.venue.toLowerCase().includes(q) ||
    e.status.toLowerCase().includes(q)
  );
  currentPage = 1;
  renderTable();
});

// ── SELECT ALL ────────────────────────────────
document.getElementById('selectAll').addEventListener('change', function () {
  document.querySelectorAll('.row-check').forEach(c => c.checked = this.checked);
});

// ── OPEN/CLOSE PANEL ──────────────────────────
function openPanel() {
  document.getElementById('createPanel').classList.add('open');
  document.getElementById('panelBackdrop').classList.add('open');
}
function closePanel() {
  document.getElementById('createPanel').classList.remove('open');
  document.getElementById('panelBackdrop').classList.remove('open');
}
document.getElementById('createEventBtn').addEventListener('click', openPanel);
document.getElementById('cpClose').addEventListener('click', closePanel);
document.getElementById('cpCancel').addEventListener('click', closePanel);
document.getElementById('panelBackdrop').addEventListener('click', closePanel);

// ── PANEL TABS ────────────────────────────────
function switchTab(tab) {
  document.querySelectorAll('.cp-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.cp-tab-content').forEach(c => c.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.getElementById('content-' + tab).classList.add('active');
}

// ── EDIT ROW ──────────────────────────────────
function openEditPanel(id) {
  const ev = EVENTS.find(e => e.id === id);
  if (!ev) return;
  currentEditEventId = id;
  document.getElementById('evTitle').value = ev.name || '';
  if (document.getElementById('evType')) document.getElementById('evType').value = ev.type || 'Conference';
  if (document.getElementById('evDate')) document.getElementById('evDate').value = ev.raw_date || '';
  if (document.getElementById('evAttendees')) document.getElementById('evAttendees').value = ev.capacity || 100;
  if (document.getElementById('evBudget')) document.getElementById('evBudget').value = ev.raw_budget || 0;
  if (document.getElementById('evDesc')) document.getElementById('evDesc').value = ev.description || '';
  if (document.getElementById('evVenue')) document.getElementById('evVenue').value = ev.venue || '';
  if (document.getElementById('evOrganizer')) document.getElementById('evOrganizer').value = ev.organizer || 'Hima Vardhan';
  if (document.getElementById('evContact')) document.getElementById('evContact').value = ev.contact || '';
  if (document.getElementById('evLink')) document.getElementById('evLink').value = ev.link || '';
  if (document.getElementById('evTags')) document.getElementById('evTags').value = ev.tags || '';
  if (document.getElementById('evVisibility')) document.getElementById('evVisibility').value = ev.visibility || 'Public';
  if (document.getElementById('evSpecial')) document.getElementById('evSpecial').value = ev.special || '';

  const cpTitle = document.querySelector('.cp-title');
  if (cpTitle) cpTitle.textContent = 'Edit Event';
  const cpCreate = document.getElementById('cpCreate');
  if (cpCreate) cpCreate.textContent = 'Save Changes';
  
  openPanel();
  showToast(`Editing "${ev.name}"`);
}

// ── DELETE ROW ────────────────────────────────
async function deleteRow(id) {
  const ev = EVENTS.find(e => e.id === id);
  const name = ev ? ev.name : 'this event';
  if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

  try {
    const res = await fetch(`/api/events/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      showToast(data.message || 'Event removed.');
      await loadEventsFromBackend();
    } else {
      showToast(data.error || 'Failed to delete event');
    }
  } catch (err) {
    console.error('Delete error:', err);
    showToast('Network error while deleting event');
  }
}

// ── CREATE / EDIT EVENT SUBMIT ───────────────────────
document.getElementById('cpCreate').addEventListener('click', async () => {
  const title = document.getElementById('evTitle').value.trim();
  const type  = document.getElementById('evType').value;
  const date  = document.getElementById('evDate').value;
  const startTime = document.getElementById('evStart')?.value || '09:00';
  const endTime = document.getElementById('evEnd')?.value || '17:00';
  const capacity = parseInt(document.getElementById('evAttendees').value) || 100;
  const budget = parseFloat(document.getElementById('evBudget').value) || 0;
  const venue = document.getElementById('evVenue')?.value || '';
  const description = document.getElementById('evDesc')?.value || '';
  const organizer = document.getElementById('evOrganizer')?.value || 'Hima Vardhan';
  const contact = document.getElementById('evContact')?.value || '';
  const link = document.getElementById('evLink')?.value || '';
  const tags = document.getElementById('evTags')?.value || '';
  const visibility = document.getElementById('evVisibility')?.value || 'Public';
  const special = document.getElementById('evSpecial')?.value || '';

  if (!title) { showToast('Please enter an event title.'); return; }
  if (!date)  { showToast('Please select an event date.'); return; }

  const payload = {
    title,
    event_type: type,
    event_date: date,
    start_date: date,
    end_date: date,
    start_time: startTime,
    end_time: endTime,
    expected_attendees: capacity,
    budget: budget,
    venue_name: venue,
    description: description,
    organizer_name: organizer,
    contact_email: contact,
    registration_link: link,
    tags: tags,
    visibility: visibility,
    special_requirements: special
  };

  try {
    let res;
    if (currentEditEventId) {
      res = await fetch(`/api/events/${currentEditEventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }
    const data = await res.json();
    if (res.ok) {
      closePanel();
      showToast(data.message || 'Event saved successfully!');
      currentEditEventId = null;
      const cpTitle = document.querySelector('.cp-title');
      if (cpTitle) cpTitle.textContent = 'Create New Event';
      const cpCreate = document.getElementById('cpCreate');
      if (cpCreate) cpCreate.textContent = 'Create Event';
      
      // reset form
      document.getElementById('evTitle').value = '';
      document.getElementById('evDate').value  = '';
      document.getElementById('evAttendees').value = '';
      document.getElementById('evBudget').value = '';
      document.getElementById('evDesc').value  = '';
      await loadEventsFromBackend();
    } else {
      showToast(data.error || 'Failed to save event');
    }
  } catch (err) {
    console.error('Save event error:', err);
    showToast('Network error saving event');
  }
});

// ── UPLOAD AREA ───────────────────────────────
document.getElementById('uploadArea').addEventListener('click', () => {
  document.getElementById('evBanner').click();
});
document.getElementById('evBanner').addEventListener('change', function () {
  if (this.files[0]) showToast(`Banner "${this.files[0].name}" selected`);
});

// ── FILTER DROPDOWNS (UX) ─────────────────────
['typeFilter','statusFilter','venueFilter','dateFilter'].forEach(id => {
  document.getElementById(id)?.addEventListener('click', () => {
    showToast('Filter options coming soon!');
  });
});

// ── TOAST ─────────────────────────────────────
function showToast(msg) {
  const e = document.querySelector('.toast');
  if (e) e.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// ── INIT ──────────────────────────────────────
loadEventsFromBackend().then(() => {
  const params = new URLSearchParams(window.location.search);
  if (params.get('create') === '1') {
    setTimeout(() => openPanel(), 300);
  } else if (params.get('edit') || params.get('id')) {
    const editId = parseInt(params.get('edit') || params.get('id'), 10);
    setTimeout(() => editEvent(editId), 350);
  }
});

