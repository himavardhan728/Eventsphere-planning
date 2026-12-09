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

// ── ROLE SELECTION ────────────────────────────
let selectedRole = 'organizer';

function selectSignupRole(btn, role) {
  document.querySelectorAll('.role-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedRole = role;

  const attendeeFields = document.getElementById('attendeeSignupFields');
  const vendorFields = document.getElementById('vendorSignupFields');
  const banner = document.getElementById('signupCategoryErrorBanner');
  if (attendeeFields) {
    attendeeFields.style.display = (role === 'attendee') ? 'block' : 'none';
  }
  if (vendorFields) {
    vendorFields.style.display = (role === 'vendor') ? 'block' : 'none';
  }
  if (banner) {
    banner.style.display = 'none';
  }
}

// ── PASSWORD TOGGLE ───────────────────────────
function togglePasswordVisibility(inputId, iconId) {
  const input = document.getElementById(inputId);
  const icon = document.getElementById(iconId);
  if (!input) return;

  if (input.type === 'password') {
    input.type = 'text';
    if (icon) {
      icon.innerHTML = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>';
    }
  } else {
    input.type = 'password';
    if (icon) {
      icon.innerHTML = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
    }
  }
}

// ── TOAST NOTIFICATIONS ───────────────────────
function showToast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ── HANDLE SIGN UP ────────────────────────────
async function handleSignUp() {
  const name = document.getElementById('nameInput').value.trim();
  const email = document.getElementById('emailInput').value.trim();
  const password = document.getElementById('passwordInput').value;
  const confirmPassword = document.getElementById('confirmPasswordInput').value;
  const terms = document.getElementById('termsAgree').checked;
  const btn = document.getElementById('signupBtn');

  const banner = document.getElementById('signupCategoryErrorBanner');
  const errorMsg = document.getElementById('signupCategoryErrorMsg');
  const catSelect = document.getElementById('attendeeSignupCategory');
  const category = (selectedRole === 'attendee' && catSelect) ? catSelect.value : '';
  const gender = (selectedRole === 'attendee' && document.getElementById('attendeeGender')) ? document.getElementById('attendeeGender').value : '';
  const phone = (selectedRole === 'attendee' && document.getElementById('attendeePhone')) ? document.getElementById('attendeePhone').value.trim() : '';

  if (banner) banner.style.display = 'none';

  if (!name) {
    showToast('Please enter your full name.');
    document.getElementById('nameInput').focus();
    return;
  }
  if (!email || !isValidEmail(email)) {
    showToast('Please enter a valid email address.');
    document.getElementById('emailInput').focus();
    return;
  }
  if (selectedRole === 'attendee' && category !== 'General' && !phone) {
    showToast('Phone number is required for privileged category identity verification.');
    document.getElementById('attendeePhone')?.focus();
    return;
  }
  if (!password || password.length < 6) {
    showToast('Password must be at least 6 characters.');
    document.getElementById('passwordInput').focus();
    return;
  }
  if (password !== confirmPassword) {
    showToast('Passwords do not match. Please re-enter.');
    document.getElementById('confirmPasswordInput').focus();
    return;
  }
  if (!terms) {
    showToast('Please accept the Terms of Service to continue.');
    return;
  }

  btn.textContent = 'Creating account...';
  btn.style.opacity = '0.7';
  btn.disabled = true;

  try {
    const payload = {
      name: name,
      email: email,
      password: password,
      role: selectedRole
    };
    if (selectedRole === 'attendee') {
      payload.category = category;
      payload.gender = gender;
      payload.phone = phone;
    }
    if (selectedRole === 'vendor') {
      const compEl = document.getElementById('vendorCompanyInput');
      const srvEl = document.getElementById('vendorServiceSelect');
      const phEl = document.getElementById('vendorPhoneInput');
      if (compEl && compEl.value.trim()) payload.company_name = compEl.value.trim();
      if (srvEl && srvEl.value) payload.service_type = srvEl.value;
      if (phEl && phEl.value.trim()) payload.phone = phEl.value.trim();
    }

    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (response.ok && result.success) {
      showToast('Account created successfully! Redirecting to sign in...');
      setTimeout(() => {
        // Redirect back to sign in page (index.html) with role and email pre-filled
        window.location.href = `index.html?registered=true&role=${encodeURIComponent(selectedRole)}&email=${encodeURIComponent(email)}`;
      }, 1200);
    } else {
      btn.textContent = 'Create Account  →';
      btn.style.opacity = '1';
      btn.disabled = false;

      // Handle category eligibility error
      if (result.suggest_general && banner && errorMsg) {
        errorMsg.textContent = result.error;
        banner.style.display = 'block';

        const switchBtn = document.getElementById('signupSwitchToGeneralBtn');
        if (switchBtn) {
          switchBtn.onclick = () => {
            if (catSelect) catSelect.value = 'General';
            banner.style.display = 'none';
            handleSignUp();
          };
        }
        const returnBtn = document.getElementById('signupReturnCategoryBtn');
        if (returnBtn) {
          returnBtn.onclick = () => {
            banner.style.display = 'none';
            if (catSelect) catSelect.focus();
          };
        }
      } else {
        showToast(result.error || 'Failed to create account. Please try again.');
      }
    }
  } catch (err) {
    console.error('Registration error:', err);
    btn.textContent = 'Create Account  →';
    btn.style.opacity = '1';
    btn.disabled = false;
    showToast('Network error while creating account.');
  }
}

// ── ENTER KEY SUBMIT ──────────────────────────
['nameInput', 'emailInput', 'passwordInput', 'confirmPasswordInput'].forEach((id, idx, arr) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      if (idx < arr.length - 1) {
        document.getElementById(arr[idx + 1])?.focus();
      } else {
        handleSignUp();
      }
    }
  });
});
