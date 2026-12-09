/**
 * attendee-home.js
 * Logic for Attendee Home Portal, dynamic user sync, metrics, and interactive dialogs
 */

(function initAttendeeHome() {
  document.addEventListener('DOMContentLoaded', () => {
    loadCurrentUser();
    setupActions();
    loadDashboardMetrics();
  });

  function loadCurrentUser() {
    let user = null;
    try {
      const stored = localStorage.getItem('eventsphere_user');
      if (stored) user = JSON.parse(stored);
    } catch(e) {}

    const nameEl = document.getElementById('topbarUserName');
    const avatarEl = document.getElementById('topbarUserAvatar');
    if (user && user.name) {
      if (nameEl) nameEl.textContent = user.name;
      if (avatarEl) avatarEl.textContent = user.name.trim().charAt(0).toUpperCase();
      const profileNameInput = document.getElementById('profileNameInput');
      const profileEmailInput = document.getElementById('profileEmailInput');
      if (profileNameInput) profileNameInput.value = user.name;
      if (profileEmailInput) profileEmailInput.value = user.email || '';
    }
  }

  function setupActions() {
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

    // 2. Logout button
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

    // 3. Edit Profile Modal triggers
    const editProfileBtn = document.getElementById('qaEditProfile');
    const profileLink = document.getElementById('dropdownProfileLink');
    const navProfile = document.getElementById('navProfile');
    [editProfileBtn, profileLink, navProfile].forEach(el => {
      if (el) {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          openModal('profileModal');
        });
      }
    });

    // 4. Notifications triggers
    const notifBtn = document.getElementById('attendeeNotifBtn');
    const qaNotifBtn = document.getElementById('qaNotifications');
    [notifBtn, qaNotifBtn].forEach(el => {
      if (el) {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          openModal('notificationsModal');
        });
      }
    });

    // 5. Learn More trigger
    const learnMoreBtn = document.getElementById('btnLearnMore');
    if (learnMoreBtn) {
      learnMoreBtn.addEventListener('click', (e) => {
        e.preventDefault();
        openModal('learnMoreModal');
      });
    }

    // 6. Profile Save action
    const saveProfileBtn = document.getElementById('saveProfileBtn');
    if (saveProfileBtn) {
      saveProfileBtn.addEventListener('click', () => {
        const nameVal = document.getElementById('profileNameInput').value.trim();
        const phoneVal = document.getElementById('profilePhoneInput').value.trim();
        if (!nameVal) {
          showToast('Please enter your full name.');
          return;
        }
        let user = {};
        try {
          const stored = localStorage.getItem('eventsphere_user');
          if (stored) user = JSON.parse(stored);
        } catch(e) {}
        user.name = nameVal;
        user.phone = phoneVal;
        localStorage.setItem('eventsphere_user', JSON.stringify(user));
        loadCurrentUser();
        closeModal('profileModal');
        showToast('Profile updated successfully!');
      });
    }

    // 7. Event details modal trigger for each upcoming event card
    document.querySelectorAll('.btn-view-details').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const eventTitle = e.target.getAttribute('data-event-title') || 'Event Details';
        const eventDate = e.target.getAttribute('data-event-date') || 'May 2025';
        const eventVenue = e.target.getAttribute('data-event-venue') || 'Convention Center';
        const eventDesc = e.target.getAttribute('data-event-desc') || 'Join this premier event on EventSphere.';

        document.getElementById('eventDetailTitle').textContent = eventTitle;
        document.getElementById('eventDetailDate').textContent = eventDate;
        document.getElementById('eventDetailVenue').textContent = eventVenue;
        document.getElementById('eventDetailDesc').textContent = eventDesc;

        openModal('eventDetailsModal');
      });
    });
  }

  async function loadDashboardMetrics() {
    try {
      const res = await fetch('/api/dashboard/stats');
      if (res.ok) {
        const stats = await res.json();
        if (stats.total_events && document.getElementById('metricTotalEvents')) {
          document.getElementById('metricTotalEvents').textContent = stats.total_events;
        }
        if (stats.total_venues && document.getElementById('metricTotalVenues')) {
          document.getElementById('metricTotalVenues').textContent = stats.total_venues;
        }
      }
    } catch(err) {
      // Keep static display counters if offline
    }
  }

  // Modal helpers
  window.openModal = function(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  };

  window.closeModal = function(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  };

  function showToast(msg) {
    const existing = document.querySelector('.home-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'home-toast';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  window.showToast = showToast;
})();
