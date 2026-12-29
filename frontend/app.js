const API =
  window.location.port === '8081' || (window.location.protocol.startsWith('http') && window.location.port === '')
    ? '/api'
    : 'http://localhost:8081/api';

const FALLBACK_CAR = 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=900';

let currentUser = null;
let activeTab = 'login';
let selectedVehicle = null;
let vehicles = [];

const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setStatusNote(el, message, tone = '') {
  el.textContent = message;
  el.classList.remove('is-error', 'is-success');
  if (tone) el.classList.add(tone);
}

// Date bounds
const dateToday = new Date().toISOString().slice(0, 10);
$('pickup').min = dateToday;
$('return').min = dateToday;
$('bookPickup').min = dateToday;
$('bookReturn').min = dateToday;

// Theme toggle with persistence
function applyTheme(isLight) {
  document.body.classList.toggle('light', isLight);
  const icon = $('themeBtn').querySelector('.theme-icon');
  if (icon) {
    icon.textContent = isLight ? '☀' : '☾';
  } else {
    $('themeBtn').textContent = isLight ? '☀' : '☾';
  }
  $('themeBtn').setAttribute('aria-pressed', String(isLight));
  try {
    localStorage.setItem('svrpTheme', isLight ? 'light' : 'dark');
  } catch (e) {}
}

try {
  applyTheme(localStorage.getItem('svrpTheme') === 'light');
} catch (e) {
  applyTheme(false);
}

$('themeBtn').onclick = () => applyTheme(!document.body.classList.contains('light'));

function updateUserUI() {
  if (currentUser) {
    $('navUserBadge').textContent = currentUser.name;
    $('navUserBadge').classList.remove('hidden');
    $('logoutBtn').classList.remove('hidden');
    $('refreshBookingsBtn').classList.remove('hidden');
  } else {
    $('navUserBadge').textContent = '';
    $('navUserBadge').classList.add('hidden');
    $('logoutBtn').classList.add('hidden');
    $('refreshBookingsBtn').classList.add('hidden');
  }
}

async function loadVehicles() {
  const cat = $('category').value;
  const loc = $('location').value.trim().toLowerCase();
  try {
    const r = await fetch(API + '/vehicles' + (cat ? '?category=' + encodeURIComponent(cat) : ''));
    if (!r.ok) throw new Error('Unable to load vehicles');
    const fetched = await r.json();
    vehicles = loc
      ? fetched.filter((v) => !v.location || v.location.toLowerCase().includes(loc))
      : fetched;
    renderVehicles();
  } catch (e) {
    $('vehicleCount').textContent = 'Unavailable';
    $('vehicles').innerHTML =
      '<p class="muted">Could not connect to the server. Start the backend and refresh.</p>';
  }
}

function renderVehicles() {
  $('vehicleCount').textContent = `${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'} available`;
  $('vehicles').innerHTML =
    vehicles
      .map(
        (v) => `
      <article class="vehicle-card">
        <div class="vehicle-media">
          <img
            src="${escapeHtml(v.imageUrl || FALLBACK_CAR)}"
            alt="${escapeHtml(v.brand)} ${escapeHtml(v.model)}"
            onerror="this.src='${FALLBACK_CAR}'"
          >
          <span class="vehicle-tag">${escapeHtml(v.category)} · ${escapeHtml(v.location || 'Available')}</span>
        </div>
        <div class="vehicle-info">
          <span class="eyebrow">${escapeHtml(v.brand)}</span>
          <h3>${escapeHtml(v.brand)} ${escapeHtml(v.model)}</h3>
          <div class="vehicle-meta">
            <span class="meta-chip">♙ ${Number(v.seats)} seats</span>
            <span class="meta-chip">⚙ ${escapeHtml(v.transmission)}</span>
            <span class="meta-chip">⛽ ${escapeHtml(v.fuelType)}</span>
          </div>
          <div class="price-row">
            <div class="price">₹${Number(v.pricePerDay).toLocaleString('en-IN')}<small> / day</small></div>
            <button class="book-btn" type="button" onclick="openBooking(${Number(v.id)})">Book now ↗</button>
          </div>
        </div>
      </article>`
      )
      .join('') || '<p class="muted">No vehicles found for this search filter.</p>';
}

$('searchBtn').onclick = loadVehicles;
$('category').onchange = loadVehicles;
$('location').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    loadVehicles();
  }
});

// Auth tabs & form
document.querySelectorAll('[data-tab]').forEach((b) => {
  b.onclick = () => setTab(b.dataset.tab);
});

function setTab(tab) {
  activeTab = tab;
  document.querySelectorAll('[data-tab]').forEach((b) => {
    const isActive = b.dataset.tab === tab;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-selected', String(isActive));
  });
  document.querySelectorAll('.register-only').forEach((x) => {
    x.classList.toggle('hidden', tab !== 'register');
  });
  $('name').required = tab === 'register';
  $('authSubmit').textContent = tab === 'login' ? 'Sign in →' : 'Create account →';
  setStatusNote($('authMessage'), '');
}

$('authForm').onsubmit = async (e) => {
  e.preventDefault();
  const payload = {
    email: $('email').value.trim(),
    password: $('password').value
  };
  if (activeTab === 'register') {
    payload.fullName = $('name').value.trim();
    payload.phone = $('phone').value.trim();
  }
  try {
    const r = await fetch(API + '/auth/' + (activeTab === 'login' ? 'login' : 'register'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.message || 'Request failed');

    if (activeTab === 'register') {
      setTab('login');
      setStatusNote($('authMessage'), 'Account created. Please sign in.', 'is-success');
      return;
    }

    currentUser = data;
    sessionStorage.setItem('svrpUser', JSON.stringify(data));
    updateUserUI();
    setStatusNote($('authMessage'), 'Welcome, ' + data.name + '!', 'is-success');
    loadBookings();
  } catch (err) {
    setStatusNote($('authMessage'), err.message, 'is-error');
  }
};

$('logoutBtn').onclick = () => {
  currentUser = null;
  try {
    sessionStorage.removeItem('svrpUser');
  } catch (e) {}
  updateUserUI();
  setStatusNote($('authMessage'), 'Signed out.');
  $('bookingFeedback').classList.add('hidden');
  $('bookingList').className = 'booking-list glass-card empty-state';
  $('bookingList').textContent = 'Sign in to view your bookings.';
};

// Booking modal & fare preview
function updateFarePreview() {
  if (!selectedVehicle) return;
  const start = $('bookPickup').value;
  const end = $('bookReturn').value;
  if (!start || !end) {
    $('farePreview').classList.add('hidden');
    return;
  }
  const diffMs = new Date(end) - new Date(start);
  const days = Math.round(diffMs / 86400000);
  if (days <= 0) {
    $('farePreview').classList.add('hidden');
    return;
  }
  const total = days * Number(selectedVehicle.pricePerDay);
  $('farePreviewAmount').textContent = `${days} day${days === 1 ? '' : 's'} · ₹${total.toLocaleString('en-IN')}`;
  $('farePreview').classList.remove('hidden');
}

$('bookPickup').onchange = () => {
  if ($('bookPickup').value) {
    $('bookReturn').min = $('bookPickup').value;
  }
  updateFarePreview();
};
$('bookReturn').onchange = updateFarePreview;

function openBooking(id) {
  selectedVehicle = vehicles.find((v) => v.id === id);
  if (!selectedVehicle) return;
  if (!currentUser) {
    setStatusNote($('authMessage'), 'Please sign in before booking.', 'is-error');
    document.querySelector('#account').scrollIntoView({ behavior: 'smooth' });
    return;
  }
  $('bookVehicleId').value = id;
  $('modalTitle').textContent = `${selectedVehicle.brand} ${selectedVehicle.model}`;
  $('modalSubtitle').textContent = `${selectedVehicle.category} · ₹${Number(selectedVehicle.pricePerDay).toLocaleString('en-IN')} / day`;
  $('bookPickup').value = $('pickup').value || '';
  $('bookReturn').value = $('return').value || '';
  $('bookLocation').value = $('location').value || selectedVehicle.location || 'Chennai';
  setStatusNote($('bookingMessage'), '');
  updateFarePreview();
  $('modal').classList.remove('hidden');
}

window.openBooking = openBooking;

$('closeModal').onclick = () => $('modal').classList.add('hidden');
$('modal').onclick = (e) => {
  if (e.target === $('modal')) $('modal').classList.add('hidden');
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('modal').classList.contains('hidden')) {
    $('modal').classList.add('hidden');
  }
});

$('bookingForm').onsubmit = async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const body = {
    customerId: currentUser.id,
    vehicleId: Number($('bookVehicleId').value),
    pickupDate: $('bookPickup').value,
    returnDate: $('bookReturn').value,
    pickupLocation: $('bookLocation').value.trim()
  };
  try {
    const r = await fetch(API + '/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.message || 'Booking failed');
    $('modal').classList.add('hidden');
    $('bookingFeedback').textContent = `Booking #${data.id} created! Total: ₹${Number(data.totalAmount).toLocaleString('en-IN')}`;
    $('bookingFeedback').classList.remove('hidden');
    loadBookings();
    document.querySelector('#myBookings').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    setStatusNote($('bookingMessage'), err.message, 'is-error');
  }
};

async function loadBookings() {
  if (!currentUser) return;
  try {
    const r = await fetch(API + '/bookings/customer/' + currentUser.id);
    if (!r.ok) throw new Error('Unable to load bookings.');
    const rows = await r.json();
    if (!rows.length) {
      $('bookingList').className = 'booking-list glass-card empty-state';
      $('bookingList').textContent = 'No bookings yet. Choose a vehicle above to reserve your first ride.';
      return;
    }
    $('bookingList').className = 'booking-list';
    $('bookingList').innerHTML = rows
      .map((b) => {
        const vehicle = vehicles.find((v) => v.id === b.vehicleId);
        const vehicleLabel = vehicle
          ? `${escapeHtml(vehicle.brand)} ${escapeHtml(vehicle.model)}`
          : `Vehicle #${Number(b.vehicleId)}`;
        const statusLower = String(b.status || 'PENDING').toLowerCase();
        return `
        <div class="booking-item">
          <div class="booking-main">
            <strong>Booking #${Number(b.id)} · ${vehicleLabel}</strong>
            <div class="booking-meta">${escapeHtml(b.pickupDate)} → ${escapeHtml(b.returnDate)}${b.pickupLocation ? ' · ' + escapeHtml(b.pickupLocation) : ''}</div>
          </div>
          <div class="booking-right">
            <span class="booking-amount">₹${Number(b.totalAmount).toLocaleString('en-IN')}</span>
            <span class="status-badge ${escapeHtml(statusLower)}">${escapeHtml(b.status)}</span>
          </div>
        </div>`;
      })
      .join('');
  } catch (e) {
    $('bookingList').className = 'booking-list glass-card empty-state';
    $('bookingList').textContent = 'Unable to load bookings.';
  }
}

$('refreshBookingsBtn').onclick = loadBookings;

// Initial bootstrap
try {
  const saved = sessionStorage.getItem('svrpUser');
  if (saved) {
    currentUser = JSON.parse(saved);
    updateUserUI();
    setStatusNote($('authMessage'), 'Signed in as ' + currentUser.name, 'is-success');
  } else {
    updateUserUI();
  }
} catch (e) {
  updateUserUI();
}

loadVehicles().then(() => {
  if (currentUser) loadBookings();
});
