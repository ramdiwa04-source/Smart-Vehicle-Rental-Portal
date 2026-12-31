const API =
  window.location.port === '8081' || (window.location.protocol.startsWith('http') && window.location.port === '')
    ? '/api'
    : `http://${window.location.hostname || '127.0.0.1'}:8081/api`;

const $ = (id) => document.getElementById(id);

function applyTheme(isLight) {
  document.body.classList.toggle('light', isLight);
  if ($('themeToggle')) $('themeToggle').checked = !isLight;
  try { localStorage.setItem('svrpTheme', isLight ? 'light' : 'dark'); } catch (e) {}
}
try { applyTheme(localStorage.getItem('svrpTheme') === 'light'); } catch (e) { applyTheme(false); }
$('themeToggle')?.addEventListener('change', (e) => applyTheme(!(e.detail?.checked ?? $('themeToggle').checked)));

function setNote(msg, tone = '') {
  const el = $('otpMessage');
  el.textContent = msg;
  el.classList.remove('is-error', 'is-success');
  if (tone) el.classList.add(tone);
}

let pending = null;
try {
  pending = JSON.parse(sessionStorage.getItem('svrpOtpChallenge') || 'null');
} catch (e) {}

if (!pending || !pending.challengeId) {
  setNote('No active OTP verification session found. Redirecting to login...', 'is-error');
  setTimeout(() => { window.location.href = './login.html'; }, 1200);
} else {
  $('otpSubtitle').textContent = `We sent a 6-digit code to ${pending.maskedEmail || 'your registered Gmail'}.`;
  if (pending.pageMode === 'owner-login') $('backToLoginLink').href = './owner-login.html';
  else if (pending.pageMode === 'admin-login') $('backToLoginLink').href = './admin-login.html';
}

const digits = Array.from(document.querySelectorAll('.otp-digit'));
if (digits[0]) digits[0].focus();

function getOtpValue() {
  return digits.map((d) => d.value.trim()).join('');
}

digits.forEach((input, idx) => {
  input.addEventListener('input', (e) => {
    const clean = e.target.value.replace(/\D/g, '');
    e.target.value = clean.slice(-1);
    if (clean && idx < digits.length - 1) digits[idx + 1].focus();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !input.value && idx > 0) {
      digits[idx - 1].focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      digits[idx - 1].focus();
    } else if (e.key === 'ArrowRight' && idx < digits.length - 1) {
      digits[idx + 1].focus();
    }
  });

  input.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
    text.split('').forEach((ch, i) => {
      if (digits[i]) digits[i].value = ch;
    });
    const nextIdx = Math.min(text.length, digits.length - 1);
    if (digits[nextIdx]) digits[nextIdx].focus();
  });
});

let expiryLeft = Number(pending?.expiresInSeconds || 300);
let resendLeft = Number(pending?.resendInSeconds || 60);

function fmt(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function renderTimers() {
  $('expiryTimer').textContent = expiryLeft > 0 ? `Expires in ${fmt(expiryLeft)}` : 'Code expired';
  const btn = $('resendOtpBtn');
  if (resendLeft > 0) {
    btn.disabled = true;
    btn.textContent = `Resend in ${resendLeft}s`;
  } else {
    btn.disabled = false;
    btn.textContent = 'Resend OTP';
  }
}

renderTimers();
const timerId = setInterval(() => {
  if (expiryLeft > 0) expiryLeft--;
  if (resendLeft > 0) resendLeft--;
  renderTimers();
}, 1000);

window.addEventListener('beforeunload', () => clearInterval(timerId));

$('resendOtpBtn').onclick = async () => {
  if (!pending || resendLeft > 0) return;
  $('resendOtpBtn').disabled = true;
  setNote('Sending a new verification code...');
  try {
    const res = await fetch(API + '/auth/otp/resend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ challengeId: pending.challengeId })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (data.retryAfterSeconds) resendLeft = Number(data.retryAfterSeconds);
      throw new Error(data.message || 'Unable to resend OTP');
    }
    expiryLeft = Number(data.expiresInSeconds || 300);
    resendLeft = Number(data.resendInSeconds || 60);
    renderTimers();
    digits.forEach((d) => { d.value = ''; });
    digits[0]?.focus();
    setNote(data.message || 'A new verification code has been sent.', 'is-success');
  } catch (err) {
    setNote(err.message, 'is-error');
    renderTimers();
  }
};

$('otpForm').onsubmit = async (e) => {
  e.preventDefault();
  if (!pending) return;
  const otp = getOtpValue();
  if (!/^\d{6}$/.test(otp)) {
    setNote('Please enter all 6 digits of your verification code.', 'is-error');
    return;
  }

  const btn = $('verifyOtpBtn');
  btn.disabled = true;
  setNote('Verifying code...');

  try {
    const res = await fetch(API + '/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ challengeId: pending.challengeId, otp })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Invalid verification code');

    if (pending.pageMode === 'owner-login' && data.role !== 'SHOP_OWNER') {
      await fetch(API + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
      sessionStorage.removeItem('svrpOtpChallenge');
      throw new Error('This login is for Shop Owners only.');
    }

    sessionStorage.removeItem('svrpOtpChallenge');
    sessionStorage.setItem('svrpUser', JSON.stringify(data));
    try {
      if (pending.rememberMe) localStorage.setItem('svrpUser', JSON.stringify(data));
      else localStorage.removeItem('svrpUser');
    } catch (err) {}

    setNote('Verified! Redirecting to your dashboard...', 'is-success');
    clearInterval(timerId);
    setTimeout(() => {
      if (data.role === 'ADMIN') window.location.href = './admin.html';
      else if (data.role === 'SHOP_OWNER') window.location.href = './owner.html';
      else window.location.href = './index.html#myBookings';
    }, 550);
  } catch (err) {
    setNote(err.message, 'is-error');
    btn.disabled = false;
  }
};
