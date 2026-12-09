// ── PROFILE SYNC HELPER (Across all EventSphere pages) ──
(async function syncGlobalUserProfile() {
  try {
    let user = null;
    const local = localStorage.getItem('eventsphere_user');
    if (local) {
      try { user = JSON.parse(local); } catch(e){}
    }

    // Refresh from /api/auth/me if active session
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          user = data.user;
          localStorage.setItem('eventsphere_user', JSON.stringify(user));
        }
      }
    } catch(e) {}

    if (user && user.name) {
      const formattedRole = (user.role || 'organizer').charAt(0).toUpperCase() + (user.role || 'organizer').slice(1);
      const initial = user.name.trim().charAt(0).toUpperCase();

      // 1. Dashboard Welcome Heading
      document.querySelectorAll('.welcome-title .text-blue').forEach(el => {
        el.textContent = user.name;
      });

      // 2. User Pill / Profile Cards (topbar)
      document.querySelectorAll('.user-name, .profile-name').forEach(el => {
        el.textContent = user.name;
      });

      document.querySelectorAll('.user-role, .profile-role').forEach(el => {
        el.textContent = formattedRole;
      });

      document.querySelectorAll('.user-avatar, .avatar-circle').forEach(el => {
        el.textContent = initial;
      });
    }
  } catch(err) {
    console.warn('Profile sync warning:', err);
  }
})();
