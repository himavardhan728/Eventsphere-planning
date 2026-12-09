/**
 * attendee-portal.js
 * Logic for Attendee Ticket Portal, Dynamic Data Binding, Verification, and Export
 */

(function initAttendeePortal() {
  let currentTicketData = null;

  // Initialize on DOM ready
  document.addEventListener('DOMContentLoaded', () => {
    setupUIEvents();
    loadAttendeeTicket();
  });

  function setupUIEvents() {
    // 1. User dropdown menu
    const userMenu = document.getElementById('userProfileMenu');
    const userDropdown = document.getElementById('userDropdownMenu');
    if (userMenu && userDropdown) {
      userMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        userDropdown.classList.toggle('show');
      });
      document.addEventListener('click', () => {
        userDropdown.classList.remove('show');
      });
    }

    // 2. Logout action
    const logoutBtn = document.getElementById('attendeeLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
        } catch(err) {}
        localStorage.removeItem('eventsphere_user');
        window.location.href = 'index.html';
      });
    }

    // 3. Back button
    const backBtn = document.getElementById('backToTicketsBtn');
    if (backBtn) {
      backBtn.addEventListener('click', (e) => {
        e.preventDefault();
        showToast('Returning to Tickets list');
      });
    }

    // 4. Download Ticket Button
    const downloadBtn = document.getElementById('downloadTicketBtn');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', handleDownloadTicket);
    }

    // 5. Print Ticket Button
    const printBtn = document.getElementById('printTicketBtn');
    if (printBtn) {
      printBtn.addEventListener('click', () => {
        window.print();
      });
    }

    // 6. Verification Form
    const verifyForm = document.getElementById('ticketVerifyForm');
    if (verifyForm) {
      verifyForm.addEventListener('submit', handleVerifyTicket);
    }
  }

  /**
   * Load attendee ticket from backend API or localStorage profile
   */
  async function loadAttendeeTicket() {
    let user = null;
    try {
      const local = localStorage.getItem('eventsphere_user');
      if (local) user = JSON.parse(local);
    } catch(e) {}

    // Synchronize UI topbar user name
    if (user && user.name) {
      const nameEl = document.getElementById('topbarUserName');
      const avatarEl = document.getElementById('topbarUserAvatar');
      if (nameEl) nameEl.textContent = user.name;
      if (avatarEl) avatarEl.textContent = user.name.trim().charAt(0).toUpperCase();
    }

    try {
      const urlParams = new URLSearchParams(window.location.search);
      const ticketIdParam = urlParams.get('ticket_id');
      const emailParam = user && user.email ? user.email : (urlParams.get('email') || '');

      let apiUrl = '/api/attendee/my-ticket';
      const queryParts = [];
      if (ticketIdParam) queryParts.push(`ticket_id=${encodeURIComponent(ticketIdParam)}`);
      if (emailParam) queryParts.push(`email=${encodeURIComponent(emailParam)}`);
      if (queryParts.length > 0) apiUrl += '?' + queryParts.join('&');

      const res = await fetch(apiUrl);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.ticket) {
          renderTicketData(data.ticket);
          return;
        }
      }
    } catch(err) {
      console.warn('Failed to load my-ticket from backend:', err);
    }

    // Fallback UI data if offline or freshly created
    renderFallbackTicket(user);
  }

  /**
   * Populate Ticket DOM with ticket model
   */
  function renderTicketData(ticket) {
    currentTicketData = ticket;

    // Header & Event Title
    const titleEl = document.getElementById('ticketEventTitle');
    if (titleEl) titleEl.textContent = ticket.event_title || 'Tech Conference 2025';

    // Attendee Name
    const nameEl = document.getElementById('ticketAttendeeName');
    if (nameEl) nameEl.textContent = ticket.attendee_name || 'Rahul Sharma';

    const avatarCircle = document.getElementById('ticketAvatarInitial');
    if (avatarCircle && ticket.attendee_name) {
      avatarCircle.textContent = ticket.attendee_name.trim().charAt(0).toUpperCase();
    }

    // Event Date
    const dateEl = document.getElementById('ticketEventDate');
    if (dateEl) {
      dateEl.textContent = formatDisplayDate(ticket.event_date);
    }

    // Venue
    const venueEl = document.getElementById('ticketVenue');
    if (venueEl) {
      const loc = ticket.venue_location ? `, ${ticket.venue_location}` : '';
      venueEl.textContent = `${ticket.venue_name || 'Grand Convention Center'}${loc}`;
    }

    // Ticket Number
    const tktNumEl = document.getElementById('ticketNumberId');
    if (tktNumEl) {
      // In the mockup it shows EVT1001
      tktNumEl.textContent = ticket.ticket_number.replace('-RS', '').replace('-DEMO', '').replace('-RK', '');
    }

    // Category
    const catEl = document.getElementById('ticketCategoryBadge');
    if (catEl) {
      catEl.textContent = ticket.ticket_type || 'General';
    }

    // QR Image
    const qrEl = document.getElementById('ticketQrImage');
    if (qrEl) {
      if (ticket.qr_image) {
        qrEl.src = ticket.qr_image;
      } else {
        // Fallback default SVG/Canvas QR
        qrEl.src = generateFallbackQR();
      }
    }

    // Sync Right Verification Panel
    syncLedgerDetails(ticket);
  }

  function renderFallbackTicket(user) {
    const defaultData = {
      event_title: 'Tech Conference 2025',
      attendee_name: user && user.name ? user.name : 'Rahul Sharma',
      event_date: '2025-04-26',
      venue_name: 'Grand Convention Center',
      venue_location: 'New Delhi',
      ticket_number: 'EVT1001',
      ticket_type: (user && user.category) ? user.category : 'General',
      ticket_status: 'Active',
      registration_status: 'Registered',
      qr_image: generateFallbackQR()
    };
    renderTicketData(defaultData);
  }

  /**
   * Sync Right Ledger Details with Ticket info
   */
  function syncLedgerDetails(t) {
    const rawNumber = t.ticket_number.replace('-RS', '').replace('-DEMO', '').replace('-RK', '');
    const ledgerTktId = document.getElementById('ledgerTicketId');
    const ledgerAttName = document.getElementById('ledgerAttendeeName');
    const ledgerEvent = document.getElementById('ledgerEvent');
    const ledgerDate = document.getElementById('ledgerDate');
    const ledgerVenue = document.getElementById('ledgerVenue');
    const ledgerCategory = document.getElementById('ledgerCategory');
    const ledgerStatus = document.getElementById('ledgerStatus');
    const verifyInput = document.getElementById('verifyTicketInput');

    if (ledgerTktId) ledgerTktId.textContent = rawNumber;
    if (ledgerAttName) ledgerAttName.textContent = t.attendee_name || 'Rahul Sharma';
    if (ledgerEvent) ledgerEvent.textContent = t.event_title || 'Tech Conference 2025';
    if (ledgerDate) ledgerDate.textContent = formatDisplayDate(t.event_date);
    if (ledgerVenue) {
      const loc = t.venue_location ? `, ${t.venue_location}` : '';
      ledgerVenue.textContent = `${t.venue_name || 'Grand Convention Center'}${loc}`;
    }
    if (ledgerCategory) ledgerCategory.textContent = t.ticket_type || 'General';
    if (ledgerStatus) {
      const isCancelled = t.ticket_status === 'Cancelled' || t.registration_status === 'Cancelled';
      const isAttended = t.attendance_status === 'Present';
      if (isCancelled) {
        ledgerStatus.textContent = 'Cancelled';
        ledgerStatus.className = 'ledger-val status-badge-val cancelled';
      } else if (isAttended) {
        ledgerStatus.textContent = 'Attended';
        ledgerStatus.className = 'ledger-val status-badge-val attended';
      } else {
        ledgerStatus.textContent = 'Valid';
        ledgerStatus.className = 'ledger-val status-badge-val';
      }
    }
    if (verifyInput && !verifyInput.value) {
      verifyInput.placeholder = `Enter Ticket ID (e.g., ${rawNumber})`;
    }
  }

  /**
   * Handle Verify Ticket Form Submission
   */
  async function handleVerifyTicket(e) {
    e.preventDefault();
    const input = document.getElementById('verifyTicketInput');
    const resultBox = document.getElementById('verifyResultCard');
    const resultTitle = document.getElementById('verifyResultTitle');
    const resultDesc = document.getElementById('verifyResultDesc');
    const resultIcon = document.getElementById('verifyResultIcon');

    const token = input.value.trim().toUpperCase();
    if (!token) {
      showToast('Please enter a Ticket ID or scan token.');
      return;
    }

    try {
      const res = await fetch('/api/tickets/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        resultBox.style.display = 'flex';
        resultBox.className = 'verify-result-status-card';
        resultIcon.className = 'status-check-circle';
        resultIcon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;
        resultTitle.className = 'status-header-title';
        resultTitle.textContent = 'Ticket Valid';
        resultDesc.textContent = 'This ticket is genuine and can be used for event entry.';
        showToast('Ticket verified: Valid and active!');
        if (data.ticket) syncLedgerDetails(data.ticket);
      } else {
        resultBox.style.display = 'flex';
        resultBox.className = 'verify-result-status-card invalid';
        resultIcon.className = 'status-check-circle invalid';
        resultIcon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
        resultTitle.className = 'status-header-title invalid';
        resultTitle.textContent = data.status || 'Ticket Invalid';
        resultDesc.textContent = data.error || 'This ticket could not be validated or is cancelled.';
        showToast(data.error || 'Ticket verification failed.');
      }
    } catch(err) {
      showToast('Error connecting to verification server.');
    }
  }

  /**
   * Download digital ticket as image
   */
  function handleDownloadTicket() {
    showToast('Downloading your digital event ticket…');
    const link = document.createElement('a');
    link.download = `EventSphere-Ticket-${(currentTicketData && currentTicketData.ticket_number) || 'EVT1001'}.png`;
    const qrEl = document.getElementById('ticketQrImage');
    link.href = qrEl ? qrEl.src : '#';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  /**
   * Helper: Format Date nicely
   */
  function formatDisplayDate(dateStr) {
    if (!dateStr) return 'April 26, 2025';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      }
    } catch(e) {}
    return dateStr;
  }

  /**
   * Helper: Clean In-App Toast
   */
  function showToast(msg) {
    const existing = document.querySelector('.portal-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'portal-toast';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  /**
   * Helper: Generate a high quality fallback QR image data URI if needed
   */
  function generateFallbackQR() {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 160, 160);
    ctx.fillStyle = '#0f172a';

    // Mock QR finder corners
    function drawFinder(x, y) {
      ctx.fillRect(x, y, 40, 40);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 6, y + 6, 28, 28);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 12, y + 12, 16, 16);
    }
    drawFinder(10, 10);
    drawFinder(110, 10);
    drawFinder(10, 110);

    // Random QR modules in between
    for (let i = 10; i < 150; i += 8) {
      for (let j = 10; j < 150; j += 8) {
        if ((i < 55 && j < 55) || (i > 105 && j < 55) || (i < 55 && j > 105)) continue;
        if ((i * 7 + j * 13) % 5 === 0) {
          ctx.fillRect(i, j, 6, 6);
        }
      }
    }
    // Logo in center
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(66, 66, 28, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(72, 72, 16, 16);
    return canvas.toDataURL('image/png');
  }

})();
