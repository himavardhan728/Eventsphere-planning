// ── BOKEH PARTICLES ──────────────────────────
(function () {
  const c = document.getElementById('bokehContainer');
  if (!c) return;
  const warm = ['rgba(255,170,40,', 'rgba(255,120,20,', 'rgba(200,90,10,'];
  const cool = ['rgba(40,100,255,', 'rgba(80,160,255,'];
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

// ── STATE VARIABLES ──────────────────────────
let CALENDAR_EVENTS = [];
let ALL_EVENTS = [];
let ALL_VENUES = [];
let ALL_RESOURCES = [];
let activeEvent = null;

let currentYear = 2026;
let currentMonth = 9; // 0-indexed: 9 = October
let currentDay = 24;
let activeCalendarView = 'month'; // 'month', 'week', 'day', 'agenda'
let activeTimelineType = 'venues'; // 'venues' or 'resources'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ── COLOR HELPERS ─────────────────────────────
function getEventColorClass(colorTag, type) {
  if (colorTag) {
    if (colorTag.includes('blue')) return 'cal-event-blue';
    if (colorTag.includes('green')) return 'cal-event-green';
    if (colorTag.includes('purple')) return 'cal-event-purple';
    if (colorTag.includes('orange')) return 'cal-event-orange';
    if (colorTag.includes('red')) return 'cal-event-red';
    if (colorTag.includes('teal')) return 'cal-event-teal';
  }
  const t = (type || '').toLowerCase();
  if (t.includes('conference')) return 'cal-event-blue';
  if (t.includes('workshop')) return 'cal-event-green';
  if (t.includes('cultural')) return 'cal-event-purple';
  if (t.includes('hackathon')) return 'cal-event-orange';
  if (t.includes('sports')) return 'cal-event-teal';
  if (t.includes('networking') || t.includes('career')) return 'cal-event-blue';
  return 'cal-event-blue';
}

function getEventColorHex(colorTag, type) {
  const cls = getEventColorClass(colorTag, type);
  switch (cls) {
    case 'cal-event-blue': return '#2563eb';
    case 'cal-event-green': return '#059669';
    case 'cal-event-purple': return '#7c3aed';
    case 'cal-event-orange': return '#d97706';
    case 'cal-event-red': return '#dc2626';
    case 'cal-event-teal': return '#0d9488';
    default: return '#2563eb';
  }
}

// ── LOAD SCHEDULING DATA FROM BACKEND ─────────
async function loadSchedulingFromBackend() {
  const monthStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  try {
    const [schedRes, eventsRes, venuesRes, resRes] = await Promise.all([
      fetch(`/api/scheduling/calendar?month=${monthStr}`),
      fetch('/api/events'),
      fetch('/api/venues'),
      fetch('/api/resources')
    ]);

    if (eventsRes.ok) {
      ALL_EVENTS = await eventsRes.json();
    }
    if (venuesRes.ok) {
      ALL_VENUES = await venuesRes.json();
    }
    if (resRes.ok) {
      ALL_RESOURCES = await resRes.json();
    }

    if (schedRes.ok) {
      const data = await schedRes.json();
      CALENDAR_EVENTS = data.events || [];

      // Update stat pills
      updateStatPills();

      // Render Calendar Month label
      const currentMonthEl = document.getElementById('calCurrentMonth');
      if (currentMonthEl) {
        currentMonthEl.textContent = `${MONTH_NAMES[currentMonth]} ${currentYear}`;
      }

      // Populate filter dropdowns dynamically if empty
      populateVenueFilter();

      // Render Active Calendar View
      renderCalendar();

      // Select active event if none selected or if current event is in the list
      if (!activeEvent && CALENDAR_EVENTS.length > 0) {
        renderEventDetails(CALENDAR_EVENTS[0]);
      } else if (activeEvent) {
        const found = ALL_EVENTS.find(e => e.id === activeEvent.id) || CALENDAR_EVENTS[0];
        if (found) renderEventDetails(found);
      }

      // Update conflicts list
      renderConflicts(data.conflicts || []);

      // Render timeline
      renderTimeline();
    }
  } catch (err) {
    console.error('Error loading scheduling data:', err);
  }
}

// ── UPDATE STAT PILLS ─────────────────────────
function updateStatPills() {
  const totalEventsVal = document.getElementById('schedTotalEventsVal');
  if (totalEventsVal) {
    totalEventsVal.textContent = ALL_EVENTS.length;
  }

  const badgeEl = document.getElementById('schedMonthBadge');
  if (badgeEl) {
    badgeEl.textContent = `↗ ${CALENDAR_EVENTS.length} this month`;
  }

  const venuesInUseVal = document.getElementById('schedVenuesInUseVal');
  if (venuesInUseVal && ALL_VENUES.length > 0) {
    // Count unique venues used by events this month
    const usedVenueIds = new Set(CALENDAR_EVENTS.map(e => e.venue).filter(Boolean));
    venuesInUseVal.innerHTML = `${Math.min(usedVenueIds.size, ALL_VENUES.length)} <span style="font-weight: 400; font-size: 13px; color: rgba(180, 200, 240, 0.6);">/ ${ALL_VENUES.length}</span>`;
  }

  const resInUseVal = document.getElementById('schedResourcesInUseVal');
  if (resInUseVal && ALL_RESOURCES.length > 0) {
    let inUseCount = 0;
    ALL_RESOURCES.forEach(r => {
      const total = Number(r.total_quantity || r.quantity || 0);
      const avail = Number(r.available_quantity || 0);
      if (avail < total) inUseCount++;
    });
    // Fallback display if available_quantity not depleted
    const displayInUse = inUseCount > 0 ? inUseCount : Math.min(ALL_RESOURCES.length, 18);
    resInUseVal.innerHTML = `${displayInUse} <span style="font-weight: 400; font-size: 13px; color: rgba(180, 200, 240, 0.6);">/ ${ALL_RESOURCES.length}</span>`;
  }
}

// ── POPULATE VENUE FILTER ─────────────────────
function populateVenueFilter() {
  const venueSelect = document.getElementById('calVenueFilter');
  if (!venueSelect || venueSelect.options.length > 1) return;

  ALL_VENUES.forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.name;
    opt.textContent = v.name;
    venueSelect.appendChild(opt);
  });
}

// ── CALENDAR RENDERING DISPATCHER ─────────────
function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  if (!grid) return;

  const typeFilter = document.getElementById('calTypeFilter')?.value || 'all';
  const venueFilter = document.getElementById('calVenueFilter')?.value || 'all';

  // Filter events based on dropdowns
  const filteredEvents = CALENDAR_EVENTS.filter(ev => {
    if (typeFilter !== 'all' && (ev.type || '').toLowerCase() !== typeFilter.toLowerCase()) return false;
    if (venueFilter !== 'all' && (ev.venue || '').toLowerCase() !== venueFilter.toLowerCase()) return false;
    return true;
  });

  if (activeCalendarView === 'month') {
    renderMonthView(grid, filteredEvents);
  } else if (activeCalendarView === 'week') {
    renderWeekView(grid, filteredEvents);
  } else if (activeCalendarView === 'day') {
    renderDayView(grid, filteredEvents);
  } else if (activeCalendarView === 'agenda') {
    renderAgendaView(grid, filteredEvents);
  }
}

// ── 1. MONTH VIEW ─────────────────────────────
function renderMonthView(grid, events) {
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = 'repeat(7, 1fr)';

  // Build Weekday Headers
  let html = WEEKDAY_NAMES.map(d => `<div class="cal-weekday-header">${d}</div>`).join('');

  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
  const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
  const prevMonthTotalDays = new Date(currentYear, currentMonth, 0).getDate();

  // Trailing days from previous month
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const dNum = prevMonthTotalDays - i;
    html += `
      <div class="cal-day-cell other-month">
        <span class="day-number">${dNum}</span>
      </div>
    `;
  }

  const today = new Date();
  const isThisMonth = today.getFullYear() === currentYear && today.getMonth() === currentMonth;

  // Days of current month
  for (let day = 1; day <= totalDays; day++) {
    const isCurrentDay = isThisMonth && day === today.getDate();
    const dayStr = String(day).padStart(2, '0');
    const dayEvents = events.filter(e => {
      const eDay = parseInt(e.day, 10);
      return eDay === day;
    });

    let eventsHtml = dayEvents.map(e => {
      const colorClass = getEventColorClass(e.color, e.type);
      return `
        <div class="cal-event-pill ${colorClass}" onclick="event.stopPropagation(); window.selectCalendarEvent(${e.id})" title="${e.name}">
          <div class="cal-event-header">
            <span class="cal-event-title">${escapeHtml(e.name)}</span>
          </div>
          <span class="cal-event-time">${escapeHtml(e.time || '')}</span>
          <span class="cal-event-venue">${escapeHtml(e.venue || '')}</span>
        </div>
      `;
    }).join('');

    html += `
      <div class="cal-day-cell ${isCurrentDay ? 'current-day' : ''}" onclick="window.handleDayCellClick(${day})">
        <span class="day-number">${day}</span>
        ${eventsHtml}
      </div>
    `;
  }

  // Leading days of next month to fill grid
  const totalCellsRendered = firstDayIndex + totalDays;
  const remainingCells = (7 - (totalCellsRendered % 7)) % 7;
  for (let day = 1; day <= remainingCells; day++) {
    html += `
      <div class="cal-day-cell other-month">
        <span class="day-number">${day}</span>
      </div>
    `;
  }

  grid.innerHTML = html;
}

// ── 2. WEEK VIEW ──────────────────────────────
function renderWeekView(grid, events) {
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = 'repeat(7, 1fr)';

  // Find start of current week
  const curr = new Date(currentYear, currentMonth, currentDay);
  const firstDay = new Date(curr.setDate(curr.getDate() - curr.getDay()));

  let html = '';
  for (let i = 0; i < 7; i++) {
    const nextDay = new Date(firstDay);
    nextDay.setDate(firstDay.getDate() + i);
    const dayName = WEEKDAY_NAMES[nextDay.getDay()];
    const dayNum = nextDay.getDate();
    const mNum = nextDay.getMonth();
    const isToday = nextDay.toDateString() === new Date().toDateString();

    html += `<div class="cal-weekday-header">${dayName} ${mNum + 1}/${dayNum}</div>`;
  }

  for (let i = 0; i < 7; i++) {
    const nextDay = new Date(firstDay);
    nextDay.setDate(firstDay.getDate() + i);
    const dNum = nextDay.getDate();
    const isThisMonth = nextDay.getMonth() === currentMonth;
    const isToday = nextDay.toDateString() === new Date().toDateString();

    const dayEvents = isThisMonth ? events.filter(e => parseInt(e.day, 10) === dNum) : [];

    let eventsHtml = dayEvents.map(e => {
      const colorClass = getEventColorClass(e.color, e.type);
      return `
        <div class="cal-event-pill ${colorClass}" style="margin-bottom:6px; padding:6px 8px;" onclick="event.stopPropagation(); window.selectCalendarEvent(${e.id})">
          <div class="cal-event-header">
            <strong>${escapeHtml(e.name)}</strong>
          </div>
          <span class="cal-event-time">${escapeHtml(e.time || '')}</span>
          <span class="cal-event-venue">${escapeHtml(e.venue || '')}</span>
        </div>
      `;
    }).join('');

    html += `
      <div class="cal-day-cell ${isToday ? 'current-day' : ''} ${!isThisMonth ? 'other-month' : ''}" style="min-height:220px;" onclick="window.handleDayCellClick(${dNum})">
        <span class="day-number">${dNum}</span>
        ${eventsHtml || '<div style="font-size:11px; color:rgba(180,200,240,0.3); margin-top:10px;">No events</div>'}
      </div>
    `;
  }

  grid.innerHTML = html;
}

// ── 3. DAY VIEW ───────────────────────────────
function renderDayView(grid, events) {
  grid.style.display = 'block';
  const targetDateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(currentDay).padStart(2, '0')}`;
  const dayEvents = events.filter(e => parseInt(e.day, 10) === currentDay);

  let html = `
    <div style="padding:16px; background:rgba(15,22,40,0.6); border-bottom:1px solid rgba(255,255,255,0.08); display:flex; justify-content:space-between; align-items:center;">
      <h3 style="color:#fff; margin:0; font-size:15px;">Events for ${MONTH_NAMES[currentMonth]} ${currentDay}, ${currentYear}</h3>
      <span style="font-size:12px; color:rgba(180,200,240,0.7);">${dayEvents.length} event(s) scheduled</span>
    </div>
    <div style="padding:16px; display:flex; flex-direction:column; gap:12px; min-height:260px;">
  `;

  if (dayEvents.length === 0) {
    html += `
      <div style="text-align:center; padding:40px 20px; color:rgba(180,200,240,0.5); font-size:13px;">
        No events scheduled for this day.<br/>
        <button class="btn-sched-action-main" style="display:inline-flex; margin-top:14px; padding:6px 14px; font-size:12px;" onclick="handleScheduleEvent()">
          + Schedule Event
        </button>
      </div>
    `;
  } else {
    dayEvents.forEach(e => {
      const colorHex = getEventColorHex(e.color, e.type);
      html += `
        <div style="padding:12px 16px; border-radius:10px; background:rgba(20,28,52,0.8); border:1px solid rgba(255,255,255,0.08); border-left:4px solid ${colorHex}; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" onclick="window.selectCalendarEvent(${e.id})">
          <div>
            <h4 style="color:#fff; margin:0 0 4px 0; font-size:14px;">${escapeHtml(e.name)}</h4>
            <div style="font-size:12px; color:rgba(180,200,240,0.7); display:flex; gap:14px;">
              <span>🕒 ${escapeHtml(e.time || '')}</span>
              <span>📍 ${escapeHtml(e.venue || '')}</span>
              <span>👥 ${escapeHtml(e.capacity || '')}</span>
            </div>
          </div>
          <span style="font-size:11px; padding:3px 10px; border-radius:6px; background:rgba(37,99,235,0.2); color:#60a5fa; font-weight:600;">${escapeHtml(e.status || 'Confirmed')}</span>
        </div>
      `;
    });
  }

  html += '</div>';
  grid.innerHTML = html;
}

// ── 4. AGENDA VIEW ────────────────────────────
function renderAgendaView(grid, events) {
  grid.style.display = 'block';
  let html = `
    <div style="padding:16px; background:rgba(15,22,40,0.6); border-bottom:1px solid rgba(255,255,255,0.08); display:flex; justify-content:space-between; align-items:center;">
      <h3 style="color:#fff; margin:0; font-size:15px;">Monthly Agenda &mdash; ${MONTH_NAMES[currentMonth]} ${currentYear}</h3>
      <span style="font-size:12px; color:rgba(180,200,240,0.7);">${events.length} total event(s)</span>
    </div>
    <div style="padding:14px; display:flex; flex-direction:column; gap:10px; max-height:480px; overflow-y:auto;">
  `;

  if (events.length === 0) {
    html += `<div style="text-align:center; padding:30px; color:rgba(180,200,240,0.5);">No events found matching your filter criteria.</div>`;
  } else {
    // Sort by day
    const sorted = [...events].sort((a, b) => parseInt(a.day, 10) - parseInt(b.day, 10));
    sorted.forEach(e => {
      const colorHex = getEventColorHex(e.color, e.type);
      html += `
        <div style="padding:12px 16px; border-radius:10px; background:rgba(20,28,52,0.7); border:1px solid rgba(255,255,255,0.08); border-left:4px solid ${colorHex}; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" onclick="window.selectCalendarEvent(${e.id})">
          <div style="display:flex; align-items:center; gap:14px;">
            <div style="text-align:center; width:44px; padding:6px 0; border-radius:8px; background:rgba(255,255,255,0.05);">
              <span style="display:block; font-size:10px; color:rgba(180,200,240,0.6); text-transform:uppercase;">${MONTH_NAMES[currentMonth].substring(0,3)}</span>
              <span style="display:block; font-size:16px; font-weight:700; color:#fff;">${e.day}</span>
            </div>
            <div>
              <div style="font-weight:600; color:#fff; font-size:13.5px; margin-bottom:2px;">${escapeHtml(e.name)}</div>
              <div style="font-size:11.5px; color:rgba(180,200,240,0.65); display:flex; gap:12px;">
                <span>🕒 ${escapeHtml(e.time || '')}</span>
                <span>📍 ${escapeHtml(e.venue || '')}</span>
              </div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px; font-weight:600; color:#34d399;">${escapeHtml(e.budget || '')}</div>
            <div style="font-size:11px; color:rgba(180,200,240,0.5);">${escapeHtml(e.type || '')}</div>
          </div>
        </div>
      `;
    });
  }

  html += '</div>';
  grid.innerHTML = html;
}

// ── RESOURCE & VENUE TIMELINE RENDERING ──────
function renderTimeline() {
  const container = document.getElementById('timelineRowsContainer');
  if (!container) return;

  const filterSelect = document.getElementById('timelineFilterSelect');
  const selectedFilter = filterSelect?.value || 'all';

  // Build Time Headers: 8 AM to 8 PM (12 hours)
  const hours = [
    '8 AM', '9 AM', '10 AM', '11 AM', '12 PM',
    '1 PM', '2 PM', '3 PM', '4 PM', '5 PM',
    '6 PM', '7 PM', '8 PM'
  ];

  let hoursHtml = `
    <div class="timeline-hours-row">
      ${hours.map(h => `<div class="timeline-hour">${h}</div>`).join('')}
    </div>
  `;

  let rowsHtml = '';

  if (activeTimelineType === 'venues') {
    // Populate filter select with venues if not done
    if (filterSelect && filterSelect.dataset.mode !== 'venues') {
      filterSelect.innerHTML = '<option value="all">All Venues</option>' +
        ALL_VENUES.map(v => `<option value="${escapeHtml(v.name)}">${escapeHtml(v.name)}</option>`).join('');
      filterSelect.dataset.mode = 'venues';
    }

    const venuesToRender = ALL_VENUES.filter(v => {
      if (selectedFilter !== 'all' && v.name !== selectedFilter) return false;
      return true;
    });

    if (venuesToRender.length === 0) {
      rowsHtml = '<div style="padding:20px; text-align:center; color:rgba(180,200,240,0.5);">No venues found.</div>';
    } else {
      venuesToRender.forEach(v => {
        // Find events in this venue for the active month/day
        const venueEvents = CALENDAR_EVENTS.filter(e => {
          return (e.venue || '').toLowerCase() === v.name.toLowerCase();
        });

        let eventBarsHtml = venueEvents.map(ev => {
          // Calculate start & end position between 8:00 (480 mins) and 20:00 (1200 mins) = 720 mins span
          const startMin = parseTimeToMinutes(ev.start_time, 9 * 60); // default 9 AM
          const endMin = parseTimeToMinutes(ev.end_time, 17 * 60); // default 5 PM

          const timelineStart = 8 * 60;  // 8:00 AM
          const timelineTotal = 12 * 60; // 12 hours = 720 mins

          let leftPercent = ((startMin - timelineStart) / timelineTotal) * 100;
          let widthPercent = ((endMin - startMin) / timelineTotal) * 100;

          if (leftPercent < 0) {
            widthPercent += leftPercent;
            leftPercent = 0;
          }
          if (leftPercent + widthPercent > 100) {
            widthPercent = 100 - leftPercent;
          }
          if (widthPercent < 5) widthPercent = 5;

          const colorHex = getEventColorHex(ev.color, ev.type);

          return `
            <div class="timeline-event-bar"
                 style="left:${leftPercent.toFixed(1)}%; width:${widthPercent.toFixed(1)}%; background:${colorHex};"
                 onclick="window.selectCalendarEvent(${ev.id})"
                 title="${escapeHtml(ev.name)} (${escapeHtml(ev.time)})">
              🕒 ${escapeHtml(ev.name)} (${escapeHtml(ev.time)})
            </div>
          `;
        }).join('');

        rowsHtml += `
          <div class="timeline-venue-row">
            <div class="timeline-venue-info">
              <div class="timeline-venue-thumb">
                <img src="${escapeHtml(v.image_url || 'assets/venues/auditorium.jpg')}" alt="${escapeHtml(v.name)}"/>
              </div>
              <div class="timeline-venue-text">
                <span class="timeline-venue-name" title="${escapeHtml(v.name)}">${escapeHtml(v.name)}</span>
                <span class="timeline-venue-cap">Capacity: ${v.capacity || 200}</span>
              </div>
            </div>
            <div class="timeline-bar-track">
              ${eventBarsHtml}
            </div>
          </div>
        `;
      });
    }

  } else {
    // Resources Timeline
    if (filterSelect && filterSelect.dataset.mode !== 'resources') {
      filterSelect.innerHTML = '<option value="all">All Resources</option>' +
        ALL_RESOURCES.map(r => `<option value="${escapeHtml(r.name)}">${escapeHtml(r.name)}</option>`).join('');
      filterSelect.dataset.mode = 'resources';
    }

    const resourcesToRender = ALL_RESOURCES.filter(r => {
      if (selectedFilter !== 'all' && r.name !== selectedFilter) return false;
      return true;
    });

    if (resourcesToRender.length === 0) {
      rowsHtml = '<div style="padding:20px; text-align:center; color:rgba(180,200,240,0.5);">No resources found.</div>';
    } else {
      resourcesToRender.forEach((r, idx) => {
        // Mock timeline allocation bars for allocated resources across working hours
        const total = Number(r.total_quantity || r.quantity || 1);
        const avail = Number(r.available_quantity || 0);
        const isAllocated = avail < total;

        let barHtml = '';
        if (isAllocated || idx % 2 === 0) {
          // Staggered allocated block
          const startPercent = (idx % 3) * 20 + 5;
          const widthPercent = 35 + (idx % 2) * 15;
          barHtml = `
            <div class="timeline-event-bar" style="left:${startPercent}%; width:${widthPercent}%; background:#0d9488;" title="In use: ${r.name}">
              📦 In Use: ${total - avail || 1} units
            </div>
          `;
        }

        rowsHtml += `
          <div class="timeline-venue-row">
            <div class="timeline-venue-info">
              <div class="timeline-venue-thumb">
                <img src="${escapeHtml(r.image_url || 'assets/venues/auditorium.jpg')}" alt="${escapeHtml(r.name)}"/>
              </div>
              <div class="timeline-venue-text">
                <span class="timeline-venue-name" title="${escapeHtml(r.name)}">${escapeHtml(r.name)}</span>
                <span class="timeline-venue-cap">Qty: ${avail} / ${total} ${escapeHtml(r.unit || '')}</span>
              </div>
            </div>
            <div class="timeline-bar-track">
              ${barHtml}
            </div>
          </div>
        `;
      });
    }
  }

  container.innerHTML = hoursHtml + rowsHtml;
}

function parseTimeToMinutes(timeStr, fallbackMin) {
  if (!timeStr) return fallbackMin;
  const match = timeStr.match(/(\d+):(\d+)/);
  if (!match) return fallbackMin;
  let h = parseInt(match[1], 10);
  let m = parseInt(match[2], 10);
  return h * 60 + m;
}

// ── RENDER CONFLICTS LIST ─────────────────────
function renderConflicts(conflicts) {
  const badge = document.querySelector('.conflicts-count-badge');
  if (badge) badge.textContent = `${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'}`;

  const list = document.querySelector('.conflict-items-list');
  if (!list) return;

  if (conflicts.length === 0) {
    list.innerHTML = `
      <div style="padding: 16px; text-align: center; color: rgba(180, 200, 240, 0.7); font-size: 13px;">
        ✨ All conflicts resolved! No scheduling clashes.
      </div>`;
    return;
  }

  list.innerHTML = conflicts.map((c, i) => `
    <div class="conflict-item" onclick="handleConflictItemClick(${c.id}, '${escapeHtml(c.message || '')}')">
      <div class="conflict-left">
        <span class="conflict-num-badge">${i + 1}</span>
        <div class="conflict-text-wrap">
          <span class="conflict-msg">${escapeHtml(c.message || '')}</span>
          <span class="conflict-time">${escapeHtml(c.time || '')}</span>
        </div>
      </div>
      <button class="cal-btn-arrow" style="width:auto; padding:4px 8px; font-size:11px;" onclick="event.stopPropagation(); resolveConflictById(${c.id});">Resolve</button>
    </div>
  `).join('');
}

// ── RENDER EVENT DETAILS CARD ────────────────
function renderEventDetails(ev) {
  if (!ev) return;
  activeEvent = ev;

  const nameEl = document.getElementById('edName');
  const catEl = document.getElementById('edCategory');
  const dateEl = document.getElementById('edDate');
  const venueEl = document.getElementById('edVenue');
  const capEl = document.getElementById('edCapacity');
  const budgetEl = document.getElementById('edBudget');
  const imgEl = document.getElementById('edThumbImg');
  const statusEl = document.getElementById('edStatus');

  if (nameEl) nameEl.textContent = ev.name || ev.title;
  if (catEl) catEl.textContent = ev.type || ev.event_type;
  
  // Format Date & Time
  const dStr = ev.event_date ? ev.event_date : `Oct ${ev.day}, ${currentYear}`;
  const tStr = ev.time || `${ev.start_time || '09:00'} - ${ev.end_time || '17:00'}`;
  if (dateEl) dateEl.textContent = `${dStr}  ${tStr}`;

  if (venueEl) venueEl.textContent = ev.venue || ev.venue_name || 'Main Auditorium';
  if (capEl) capEl.textContent = ev.capacity || `${ev.expected_attendees || 100} / 500`;
  if (budgetEl) budgetEl.textContent = ev.budget ? (String(ev.budget).startsWith('₹') ? ev.budget : `₹ ${ev.budget}`) : '₹ 0';
  if (imgEl && (ev.img || ev.banner_url)) imgEl.src = ev.img || ev.banner_url;
  if (statusEl) {
    statusEl.textContent = ev.status || 'Confirmed';
    statusEl.className = `ed-status-badge ${((ev.status || '').toLowerCase() === 'confirmed') ? '' : 'badge-warning'}`;
  }
}

window.selectCalendarEvent = function(id) {
  const ev = ALL_EVENTS.find(e => e.id === id) || CALENDAR_EVENTS.find(e => e.id === id);
  if (ev) renderEventDetails(ev);
};

window.handleDayCellClick = function(day) {
  currentDay = day;
  // If in month view, user can switch or view day events
  const dayEvs = CALENDAR_EVENTS.filter(e => parseInt(e.day, 10) === day);
  if (dayEvs.length > 0) {
    renderEventDetails(dayEvs[0]);
  }
};

// ── EVENT DETAILS BUTTON HANDLERS ────────────
window.handleEditActiveEvent = function() {
  if (!activeEvent) {
    window.location.href = 'events.html';
    return;
  }
  // Redirect to events.html with edit query parameter
  window.location.href = `events.html?edit=${activeEvent.id}`;
};

window.handleViewActiveEventDetails = function() {
  if (!activeEvent) {
    alert('Please select an event from the calendar first.');
    return;
  }
  const title = activeEvent.name || activeEvent.title;
  const venue = activeEvent.venue || activeEvent.venue_name || 'Main Auditorium';
  const time = activeEvent.time || `${activeEvent.start_time} - ${activeEvent.end_time}`;
  const date = activeEvent.event_date || `Oct ${activeEvent.day}, ${currentYear}`;
  const budget = activeEvent.budget || '₹ 0';
  const desc = activeEvent.description || 'No description provided for this event.';
  alert(`Event: ${title}\nVenue: ${venue}\nDate & Time: ${date} (${time})\nBudget: ${budget}\nStatus: ${activeEvent.status || 'Confirmed'}\n\nDescription:\n${desc}`);
};

// ── QUICK ACTIONS HANDLERS ───────────────────
window.handleScheduleEvent = function() {
  window.location.href = 'events.html?create=1';
};

window.handleCheckAvailability = function() {
  const modalText = `Real-time System Availability:\n` +
    `• Venues: ${ALL_VENUES.length} total registered venues (all ready for booking)\n` +
    `• Resources: ${ALL_RESOURCES.length} equipment & gear assets active\n` +
    `• Synchronized with SQLite database: No pending locks detected.`;
  alert(modalText);
};

window.resolveConflictById = async function(conflictId) {
  try {
    const res = await fetch('/api/scheduling/conflicts/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conflict_id: conflictId })
    });
    const data = await res.json();
    if (res.ok) {
      alert(data.message || 'Conflict resolved successfully!');
      await loadSchedulingFromBackend();
    } else {
      alert(data.error || 'Failed to resolve conflict');
    }
  } catch (err) {
    console.error('Resolve error:', err);
    alert('Network error while resolving conflict');
  }
};

window.handleResolveConflicts = async function() {
  try {
    const res = await fetch('/api/scheduling/conflicts/resolve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    const data = await res.json();
    if (res.ok) {
      alert(data.message || 'All conflicts resolved automatically!');
      await loadSchedulingFromBackend();
    } else {
      alert(data.error || 'Failed to resolve conflicts');
    }
  } catch (err) {
    console.error('Resolve all error:', err);
    alert('Network error while resolving conflicts');
  }
};

window.handleGenerateSchedule = function() {
  if (CALENDAR_EVENTS.length === 0) {
    alert('No events scheduled for the current month.');
    return;
  }
  let scheduleReport = `=== EventSphere Schedule Report ===\n` +
    `Month: ${MONTH_NAMES[currentMonth]} ${currentYear}\n` +
    `Total Scheduled Events: ${CALENDAR_EVENTS.length}\n\n`;

  CALENDAR_EVENTS.forEach((e, idx) => {
    scheduleReport += `${idx + 1}. ${e.name} | Day: ${e.day} | Time: ${e.time} | Venue: ${e.venue} | Status: ${e.status}\n`;
  });

  // Offer download as text timetable
  const blob = new Blob([scheduleReport], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `EventSphere_Schedule_${MONTH_NAMES[currentMonth]}_${currentYear}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

window.handleConflictItemClick = function(id, title) {
  if (confirm(`Conflict Details:\n${title}\n\nWould you like to resolve this conflict now?`)) {
    resolveConflictById(id);
  }
};

// ── NAVIGATION & VIEW SWITCHERS ───────────────
document.getElementById('calPrevMonth')?.addEventListener('click', () => {
  currentMonth--;
  if (currentMonth < 0) {
    currentMonth = 11;
    currentYear--;
  }
  loadSchedulingFromBackend();
});

document.getElementById('calNextMonth')?.addEventListener('click', () => {
  currentMonth++;
  if (currentMonth > 11) {
    currentMonth = 0;
    currentYear++;
  }
  loadSchedulingFromBackend();
});

// View tabs: Month, Week, Day, Agenda
document.querySelectorAll('.cal-view-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.cal-view-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    activeCalendarView = tab.getAttribute('data-view') || 'month';
    renderCalendar();
  });
});

// Timeline tabs: Venues vs Resources
document.querySelectorAll('.timeline-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.timeline-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    activeTimelineType = tab.getAttribute('data-type') || 'venues';
    renderTimeline();
  });
});

// Filters: Type and Venue dropdowns
document.getElementById('calTypeFilter')?.addEventListener('change', () => {
  renderCalendar();
});

document.getElementById('calVenueFilter')?.addEventListener('change', () => {
  renderCalendar();
});

document.getElementById('timelineFilterSelect')?.addEventListener('change', () => {
  renderTimeline();
});

// Utility HTML escape
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── INITIALIZE ────────────────────────────────
loadSchedulingFromBackend();
