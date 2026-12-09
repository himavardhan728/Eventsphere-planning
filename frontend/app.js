// ── BOKEH PARTICLES ──────────────────────────
(function () {
  const container = document.getElementById('bokehContainer');
  const warmColors = [
    'rgba(255,170,40,',
    'rgba(255,120,20,',
    'rgba(255,200,60,',
    'rgba(200,90,10,',
    'rgba(255,140,30,',
  ];
  const coolColors = [
    'rgba(40,100,255,',
    'rgba(80,160,255,',
    'rgba(30,60,200,',
  ];

  const count = 55;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('div');
    dot.className = 'bokeh-dot';
    const isWarm = Math.random() > 0.45;
    const palette = isWarm ? warmColors : coolColors;
    const color = palette[Math.floor(Math.random() * palette.length)];
    const size = Math.random() * 12 + 4;
    const opacity = Math.random() * 0.55 + 0.1;
    const duration = Math.random() * 10 + 8;
    const delay = Math.random() * 14;
    const left = Math.random() * 100;
    const top = Math.random() * 100;

    dot.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${left}%;
      top: ${top}%;
      background: radial-gradient(circle, ${color}${opacity}) 0%, ${color}0) 100%);
      animation-duration: ${duration}s;
      animation-delay: ${delay}s;
      filter: blur(${Math.random() * 3 + 1}px);
    `;
    container.appendChild(dot);
  }
})();

// ── ROLE SELECTION ────────────────────────────
function selectRole(btn, role) {
  document.querySelectorAll('.role-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');

  const attendeeFields = document.getElementById('attendeeLoginFields');
  const banner = document.getElementById('categoryErrorBanner');
  if (attendeeFields) {
    attendeeFields.style.display = (role === 'attendee') ? 'block' : 'none';
  }
  if (banner) {
    banner.style.display = 'none';
  }
}

// ── TOGGLE PASSWORD ───────────────────────────
let pwVisible = false;
function togglePassword() {
  const input = document.getElementById('passwordInput');
  const icon  = document.getElementById('eyeIcon');
  pwVisible = !pwVisible;
  input.type = pwVisible ? 'text' : 'password';
  if (pwVisible) {
    icon.innerHTML = `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
    <line x1="1" y1="1" x2="23" y2="23"/>`;
  } else {
    icon.innerHTML = `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>`;
  }
}

// ── SIGN IN HANDLER ───────────────────────────
async function handleSignIn() {
  const email    = document.getElementById('emailInput').value.trim();
  const password = document.getElementById('passwordInput').value;
  const btn      = document.getElementById('signInBtn');
  const activeRoleTab = document.querySelector('.role-tab.active span');
  const role = activeRoleTab ? activeRoleTab.textContent.toLowerCase() : 'organizer';

  const categorySelect = document.getElementById('attendeeCategorySelect');
  const category = (role === 'attendee' && categorySelect) ? categorySelect.value : '';
  const phoneInput = document.getElementById('attendeePhoneInput');
  const phone = (role === 'attendee' && phoneInput) ? phoneInput.value.trim() : '';

  const banner = document.getElementById('categoryErrorBanner');
  const errorMsg = document.getElementById('categoryErrorMsg');

  if (banner) banner.style.display = 'none';

  if (!email) { showToast('Please enter your email address.'); return; }
  if (!password) { showToast('Please enter your password.'); return; }
  if (!isValidEmail(email)) { showToast('Please enter a valid email address.'); return; }

  // Animate button
  btn.textContent = 'Signing in…';
  btn.style.opacity = '0.8';
  btn.disabled = true;

  try {
    const payload = { email, password, role };
    if (role === 'attendee') {
      payload.category = category;
      payload.phone = phone;
    }

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await res.json();
    if (res.ok && result.success) {
      btn.textContent = '✓  Signed In';
      btn.style.background = 'linear-gradient(135deg,#059669,#10b981)';
      // Save authenticated user profile in localStorage for instant synchronization across all pages
      if (result.user) {
        localStorage.setItem('eventsphere_user', JSON.stringify(result.user));
      }
      showToast(`Welcome back, ${result.user.name}! Redirecting…`);
      setTimeout(() => {
        const userRole = (result.user && result.user.role ? result.user.role : role || '').toLowerCase();
        if (userRole === 'attendee') {
          window.location.href = 'attendee-home.html';
        } else if (userRole === 'vendor') {
          window.location.href = 'vendor-dashboard.html';
        } else {
          // Admin & Organizer display existing dashboard
          window.location.href = 'dashboard.html';
        }
      }, 1000);
    } else {
      btn.textContent = 'Sign In  →';
      btn.style.opacity = '1';
      btn.disabled = false;

      // Handle category eligibility error
      if (result.suggest_general && banner && errorMsg) {
        errorMsg.textContent = result.error;
        banner.style.display = 'block';

        const switchBtn = document.getElementById('switchToGeneralBtn');
        if (switchBtn) {
          switchBtn.onclick = () => {
            if (categorySelect) categorySelect.value = 'General';
            banner.style.display = 'none';
            handleSignIn();
          };
        }
        const returnBtn = document.getElementById('returnCategoryBtn');
        if (returnBtn) {
          returnBtn.onclick = () => {
            banner.style.display = 'none';
            if (categorySelect) categorySelect.focus();
          };
        }
      } else {
        showToast(result.error || 'Sign in failed. Please check credentials.');
        if (result.error && result.error.includes('Category mismatch') && categorySelect) {
          categorySelect.focus();
          categorySelect.style.outline = '2px solid #ef4444';
          setTimeout(() => { categorySelect.style.outline = 'none'; }, 3000);
        }
      }
    }
  } catch (err) {
    btn.textContent = 'Sign In  →';
    btn.style.opacity = '1';
    btn.disabled = false;
    showToast('Network error while signing in.');
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ── TOAST ─────────────────────────────────────
function showToast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

// ── CREATE ACCOUNT ────────────────────────────
const createAccountBtn = document.getElementById('createAccountBtn');
if (createAccountBtn) {
  createAccountBtn.addEventListener('click', () => {
    window.location.href = 'register.html';
  });
}

// ── SOCIAL BTNS ───────────────────────────────
document.getElementById('googleLoginBtn').addEventListener('click', () => showToast('Google sign-in coming soon!'));
document.getElementById('githubLoginBtn').addEventListener('click', () => showToast('GitHub sign-in coming soon!'));
document.getElementById('microsoftLoginBtn').addEventListener('click', () => showToast('Microsoft sign-in coming soon!'));

// ── FORGOT PASSWORD ───────────────────────────
document.getElementById('forgotPasswordLink').addEventListener('click', e => {
  e.preventDefault();
  showToast('Password reset link will be sent to your email!');
});

// ── ENTER KEY SUBMIT ─────────────────────────
document.getElementById('passwordInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') handleSignIn();
});
document.getElementById('emailInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('passwordInput').focus();
});

// ── ON LOAD PRE-FILL FROM REGISTRATION ───────
(function () {
  const urlParams = new URLSearchParams(window.location.search);
  const isRegistered = urlParams.get('registered');
  const role = urlParams.get('role');
  const email = urlParams.get('email');

  if (role) {
    const tab = document.getElementById('tab-' + role.toLowerCase());
    if (tab) {
      document.querySelectorAll('.role-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    }
  }

  if (email && document.getElementById('emailInput')) {
    document.getElementById('emailInput').value = email;
    document.getElementById('passwordInput').focus();
  }

  if (isRegistered === 'true') {
    showToast('Account created successfully! Please sign in with your credentials.');
  }
})();
