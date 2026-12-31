const API =
  window.location.port === '8081' || (window.location.protocol.startsWith('http') && window.location.port === '')
    ? '/api'
    : `http://${window.location.hostname || '127.0.0.1'}:8081/api`;

const pageMode = document.body.dataset.authPage || 'login';
const isSignup = pageMode === 'signup' || pageMode === 'owner-signup';
const isOwner = pageMode === 'owner-login' || pageMode === 'owner-signup';
const isAdmin = pageMode === 'admin-login';
const $ = (id) => document.getElementById(id);

const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let isSubmitting = false;
let slingResetTimer = null;
let slingAnimFrame = null;
let slingHolding = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function setStatusNote(el, message, tone = '') {
  if (!el) return;
  el.textContent = message;
  el.classList.remove('is-error', 'is-success');
  if (tone) el.classList.add(tone);
}

// Theme toggle (<avt-doctordoom>: OFF = Light Mode, ON = Dark Mode) synced with main portal
function applyTheme(isLight) {
  document.body.classList.toggle('light', isLight);
  const toggle = $('themeToggle');
  if (toggle) {
    toggle.checked = !isLight;
  }
  const dock = $('mainDock');
  if (dock) {
    dock.setAttribute('theme', isLight ? 'light' : 'dark');
  }
  try {
    localStorage.setItem('svrpTheme', isLight ? 'light' : 'dark');
  } catch (e) {}
}

try {
  applyTheme(localStorage.getItem('svrpTheme') === 'light');
} catch (e) {
  applyTheme(false);
}

const themeToggle = $('themeToggle');
if (themeToggle) {
  themeToggle.addEventListener('change', (e) => {
    const isDark = Boolean(e.detail?.checked ?? themeToggle.checked);
    applyTheme(!isDark);
  });
}

// Password visibility toggles
document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
  btn.onclick = () => {
    const input = $(btn.dataset.togglePassword);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    btn.querySelector('.eye-open').classList.toggle('hidden', show);
    btn.querySelector('.eye-closed').classList.toggle('hidden', !show);
  };
});

// Password strength meter
function updatePasswordStrength(pw) {
  const wrap = $('strengthWrap');
  const label = $('strengthLabel');
  if (!wrap || !label) return;
  if (!pw) {
    wrap.removeAttribute('data-strength');
    label.textContent = 'Password strength';
    return;
  }
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  score = Math.max(1, Math.min(4, score));
  wrap.dataset.strength = String(score);
  label.textContent = ['', 'Weak', 'Fair', 'Good', 'Strong'][score];
}

if (isSignup && $('password')) {
  $('password').addEventListener('input', () => updatePasswordStrength($('password').value));
}

// Forgot password notice
if ($('forgotPasswordLink')) {
  $('forgotPasswordLink').onclick = (e) => {
    e.preventDefault();
    setStatusNote(
      $('authMessage'),
      'Password reset is not enabled on this server yet. Contact VeloRent support.'
    );
  };
}

// Floating Dot Matrix Dock cross-page navigation
const mainDock = $('mainDock');
if (mainDock) {
  mainDock.addEventListener('dock-select', (e) => {
    const id = e.detail?.id;
    if (id === 'home') window.location.href = './index.html#top';
    else if (id === 'vehicles') window.location.href = './index.html#fleet';
    else if (id === 'search') window.location.href = './index.html#search';
    else if (id === 'bookings') window.location.href = './index.html#myBookings';
  });
}

// Redirect notices
if (!isSignup) {
  const params = new URLSearchParams(window.location.search);
  if (params.get('registered') === '1') {
    setStatusNote($('authMessage'), 'Account created successfully! Please sign in.', 'is-success');
  } else if (params.get('next') === 'booking') {
    setStatusNote($('authMessage'), 'Please sign in to book a vehicle.');
  } else if (params.get('error') === 'forbidden') {
    setStatusNote($('authMessage'), 'Please sign in with an authorized account.', 'is-error');
  }
}

// Slingshot geometry & state machine: idle | pull | launch | checking | wrong | right
function renderSlingGeometry() {
  const stage = $('slingshotStage');
  const svg = $('slingBandsSvg');
  const anchorL = $('slingAnchorLeft');
  const anchorR = $('slingAnchorRight');
  const btn = $('authSubmit');
  const left = $('slingBandLeft');
  const right = $('slingBandRight');
  const leftGlow = $('slingBandLeftGlow');
  const rightGlow = $('slingBandRightGlow');
  if (!stage || !svg || !anchorL || !anchorR || !btn || !left || !right) return;

  const sRect = stage.getBoundingClientRect();
  if (!sRect.width || !sRect.height) return;

  const aL = anchorL.getBoundingClientRect();
  const aR = anchorR.getBoundingClientRect();
  const bRect = btn.getBoundingClientRect();

  svg.setAttribute('viewBox', `0 0 ${sRect.width.toFixed(1)} ${sRect.height.toFixed(1)}`);

  const axL = aL.left + aL.width / 2 - sRect.left;
  const ayL = aL.top + aL.height / 2 - sRect.top;
  const axR = aR.left + aR.width / 2 - sRect.left;
  const ayR = aR.top + aR.height / 2 - sRect.top;

  const bxL = bRect.left - sRect.left + 8;
  const byL = bRect.top + bRect.height / 2 - sRect.top;
  const bxR = bRect.right - sRect.left - 8;
  const byR = bRect.top + bRect.height / 2 - sRect.top;

  const state = stage.dataset.state || 'idle';
  const sag = state === 'pull' && !prefersReducedMotion ? 10 : state === 'launch' && !prefersReducedMotion ? -7 : 0;

  const cxL = (axL + bxL) / 2;
  const cyL = (ayL + byL) / 2 + sag;
  const cxR = (axR + bxR) / 2;
  const cyR = (ayR + byR) / 2 + sag;

  const dL = `M ${axL.toFixed(1)} ${ayL.toFixed(1)} Q ${cxL.toFixed(1)} ${cyL.toFixed(1)} ${bxL.toFixed(1)} ${byL.toFixed(1)}`;
  const dR = `M ${axR.toFixed(1)} ${ayR.toFixed(1)} Q ${cxR.toFixed(1)} ${cyR.toFixed(1)} ${bxR.toFixed(1)} ${byR.toFixed(1)}`;

  left.setAttribute('d', dL);
  right.setAttribute('d', dR);
  if (leftGlow) leftGlow.setAttribute('d', dL);
  if (rightGlow) rightGlow.setAttribute('d', dR);
}

function trackSlingFrames(durationMs = 460) {
  cancelAnimationFrame(slingAnimFrame);
  if (prefersReducedMotion) {
    renderSlingGeometry();
    return;
  }
  const end = performance.now() + durationMs;
  const tick = (now) => {
    renderSlingGeometry();
    if (now < end) slingAnimFrame = requestAnimationFrame(tick);
  };
  slingAnimFrame = requestAnimationFrame(tick);
}

function defaultSubmitLabel() {
  if (isAdmin) return 'Admin Sign In';
  if (isOwner) return isSignup ? 'Create Owner Account' : 'Owner Sign In';
  return isSignup ? 'Create Account' : 'Sign In';
}

function setSlingshotState(state, customLabel) {
  const stage = $('slingshotStage');
  const btn = $('authSubmit');
  const text = $('authSubmitText');
  if (!stage || !btn || !text) return;

  clearTimeout(slingResetTimer);
  stage.dataset.state = state;
  btn.dataset.state = state;
  btn.setAttribute('aria-busy', String(state === 'checking'));
  btn.disabled = state === 'checking' || state === 'right';
  trackSlingFrames(state === 'wrong' || state === 'right' ? 620 : 420);

  if (customLabel) text.textContent = customLabel;
  else if (state === 'checking') text.textContent = 'Checking...';
  else if (state === 'wrong') text.textContent = 'Try Again';
  else if (state === 'right') text.textContent = isSignup ? 'Account Created!' : 'Welcome Back!';
  else text.textContent = defaultSubmitLabel();
}

function triggerWrongState(message) {
  setStatusNote($('authMessage'), message, 'is-error');
  setSlingshotState('wrong');
  isSubmitting = false;
  slingResetTimer = setTimeout(() => {
    if (!isSubmitting && $('slingshotStage')?.dataset.state === 'wrong') {
      setSlingshotState('idle');
    }
  }, prefersReducedMotion ? 900 : 1250);
}

const slingBtn = $('authSubmit');
if (slingBtn) {
  const onPress = () => {
    if (isSubmitting || slingBtn.dataset.state === 'right') return;
    slingHolding = true;
    setSlingshotState('pull', defaultSubmitLabel());
  };
  const onRelease = () => {
    if (!slingHolding) return;
    slingHolding = false;
    if (!isSubmitting && slingBtn.dataset.state === 'pull') {
      setSlingshotState('launch', defaultSubmitLabel());
      slingResetTimer = setTimeout(() => {
        if (!isSubmitting && $('slingshotStage')?.dataset.state === 'launch') {
          setSlingshotState('idle');
        }
      }, 220);
    }
  };
  slingBtn.addEventListener('pointerdown', onPress);
  slingBtn.addEventListener('mousedown', onPress);
  slingBtn.addEventListener('touchstart', onPress, { passive: true });
  window.addEventListener('pointerup', onRelease);
  window.addEventListener('mouseup', onRelease);
  window.addEventListener('touchend', onRelease, { passive: true });
  ['pointercancel', 'touchcancel'].forEach((evt) => {
    slingBtn.addEventListener(evt, () => {
      slingHolding = false;
      if (!isSubmitting && slingBtn.dataset.state === 'pull') setSlingshotState('idle');
    });
  });
}

window.addEventListener('resize', renderSlingGeometry);
window.addEventListener('load', renderSlingGeometry);
requestAnimationFrame(renderSlingGeometry);

// Form submission
$('authForm').onsubmit = async (e) => {
  e.preventDefault();
  if (isSubmitting) return;

  const email = $('email').value.trim();
  const password = $('password').value;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    triggerWrongState('Please enter a valid email address.');
    return;
  }
  if (!password) {
    triggerWrongState('Please enter your password.');
    return;
  }

  const payload = { email, password };
  if (isSignup) {
    const fullName = $('name').value.trim();
    const confirmPassword = $('confirmPassword').value;
    if (!fullName) {
      triggerWrongState('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      triggerWrongState('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      triggerWrongState('Passwords do not match.');
      return;
    }
    payload.fullName = fullName;
    payload.phone = $('phone') ? $('phone').value.trim() : '';
  }

  let endpoint = '/auth/login';
  if (pageMode === 'signup') endpoint = '/auth/register';
  else if (pageMode === 'owner-signup') endpoint = '/auth/owner/register';
  else if (pageMode === 'admin-login') endpoint = '/auth/admin/login';

  isSubmitting = true;
  if (!prefersReducedMotion) {
    if ($('slingshotStage')?.dataset.state !== 'pull') {
      setSlingshotState('pull', defaultSubmitLabel());
      await sleep(170);
    }
    setSlingshotState('launch', defaultSubmitLabel());
    await sleep(150);
  }
  setSlingshotState('checking');
  setStatusNote($('authMessage'), isSignup ? 'Creating your account...' : 'Verifying credentials...');

  try {
    const r = await fetch(API + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(data.message || 'Authentication failed');

    if (isSignup) {
      setSlingshotState('right', 'Account Created!');
      setStatusNote($('authMessage'), 'Account created! Redirecting to login...', 'is-success');
      await sleep(prefersReducedMotion ? 350 : 950);
      window.location.href = isOwner ? './owner-login.html?registered=1' : './login.html?registered=1';
      return;
    }

    if (data.otpRequired && data.challengeId) {
      sessionStorage.setItem('svrpOtpChallenge', JSON.stringify({
        challengeId: data.challengeId,
        maskedEmail: data.maskedEmail,
        expiresInSeconds: data.expiresInSeconds || 300,
        resendInSeconds: data.resendInSeconds || 60,
        role: data.role,
        pageMode,
        rememberMe: Boolean($('rememberMe')?.checked)
      }));
      setSlingshotState('right', 'Code Sent!');
      setStatusNote($('authMessage'), data.message || 'Verification code sent to your Gmail.', 'is-success');
      await sleep(prefersReducedMotion ? 250 : 650);
      window.location.href = './verify-otp.html';
      return;
    }

    // Role gate for dedicated Owner login page
    if (pageMode === 'owner-login' && data.role !== 'SHOP_OWNER') {
      await fetch(API + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
      triggerWrongState('This login is for Shop Owners. Use customer login or register a shop owner account.');
      return;
    }

    sessionStorage.setItem('svrpUser', JSON.stringify(data));
    try {
      if ($('rememberMe')?.checked) localStorage.setItem('svrpUser', JSON.stringify(data));
      else localStorage.removeItem('svrpUser');
    } catch (err) {}

    setSlingshotState('right', 'Welcome Back!');
    setStatusNote($('authMessage'), 'Welcome, ' + data.name + '! Redirecting...', 'is-success');
    await sleep(prefersReducedMotion ? 300 : 800);

    if (data.role === 'ADMIN') window.location.href = './admin.html';
    else if (data.role === 'SHOP_OWNER') window.location.href = './owner.html';
    else window.location.href = './index.html#myBookings';
  } catch (err) {
    triggerWrongState(err.message || 'Unable to connect to the server.');
  }
};
