const API =
  window.location.port === '8081' || (window.location.protocol.startsWith('http') && window.location.port === '')
    ? '/api'
    : `http://${window.location.hostname || '127.0.0.1'}:8081/api`;

const FALLBACK_CAR = 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=900';

let currentUser = null;
let selectedVehicle = null;
let vehicles = [];
let activeVehicleType = '';
let activeShopId = null;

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
  if (!el) return;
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

// Theme toggle (<avt-doctordoom>: OFF = Light Mode, ON = Dark Mode) with persistence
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

function updateUserUI() {
  const roleLink = $('navRoleLink');
  const partnerLink = $('navPartnerLink');
  if (currentUser) {
    $('navUserBadge').textContent = currentUser.name;
    $('navUserBadge').classList.remove('hidden');
    if ($('navLoginLink')) $('navLoginLink').classList.add('hidden');
    if ($('navLogoutBtn')) $('navLogoutBtn').classList.remove('hidden');
    if (roleLink) {
      if (currentUser.role === 'ADMIN') {
        roleLink.href = './admin.html';
        roleLink.textContent = 'Admin Panel';
        roleLink.classList.remove('hidden');
        if (partnerLink) partnerLink.classList.add('hidden');
      } else if (currentUser.role === 'SHOP_OWNER') {
        roleLink.href = './owner.html';
        roleLink.textContent = 'Shop Panel';
        roleLink.classList.remove('hidden');
        if (partnerLink) partnerLink.classList.add('hidden');
      } else {
        roleLink.classList.add('hidden');
        if (partnerLink) partnerLink.classList.remove('hidden');
      }
    }
    $('refreshBookingsBtn').classList.remove('hidden');
  } else {
    $('navUserBadge').textContent = '';
    $('navUserBadge').classList.add('hidden');
    if ($('navLoginLink')) $('navLoginLink').classList.remove('hidden');
    if ($('navLogoutBtn')) $('navLogoutBtn').classList.add('hidden');
    if (roleLink) roleLink.classList.add('hidden');
    if (partnerLink) partnerLink.classList.remove('hidden');
    $('refreshBookingsBtn').classList.add('hidden');
    $('bookingList').className = 'booking-list glass-card empty-state';
    $('bookingList').innerHTML = 'Please <a href="./login.html">sign in</a> to view your bookings.';
  }
}

async function handleLogout() {
  await fetch(API + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
  currentUser = null;
  try {
    sessionStorage.removeItem('svrpUser');
    localStorage.removeItem('svrpUser');
  } catch (e) {}
  $('bookingFeedback').classList.add('hidden');
  updateUserUI();
}

if ($('navLogoutBtn')) $('navLogoutBtn').onclick = handleLogout;
if ($('mobileLogoutBtn')) $('mobileLogoutBtn').onclick = handleLogout;

// Floating Dot Matrix Dock navigation & scroll sync
const mainDock = $('mainDock');
if (mainDock) {
  mainDock.addEventListener('dock-select', (e) => {
    const id = e.detail?.id;
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (id === 'vehicles') {
      document.querySelector('#fleet')?.scrollIntoView({ behavior: 'smooth' });
    } else if (id === 'search') {
      document.querySelector('#search')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => $('category')?.focus({ preventScroll: true }), 420);
    } else if (id === 'bookings') {
      document.querySelector('#myBookings')?.scrollIntoView({ behavior: 'smooth' });
    } else if (id === 'profile') {
      if (currentUser) {
        document.querySelector('#myBookings')?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.location.href = './login.html';
      }
    }
  });

  // Sync active dock tab on scroll
  let scrollSpyLocked = false;
  mainDock.addEventListener('dock-select', () => {
    scrollSpyLocked = true;
    setTimeout(() => { scrollSpyLocked = false; }, 650);
  });

  const sections = [
    { id: 'home', el: document.querySelector('.hero') },
    { id: 'search', el: document.querySelector('#search') },
    { id: 'vehicles', el: document.querySelector('#fleet') },
    { id: 'bookings', el: document.querySelector('#myBookings') },
  ].filter((s) => s.el);

  const onScrollSpy = () => {
    if (scrollSpyLocked) return;
    const probe = window.scrollY + window.innerHeight * 0.32;
    let activeId = 'home';
    for (const s of sections) {
      if (s.el.offsetTop <= probe) activeId = s.id;
    }
    if (mainDock.active !== activeId) {
      mainDock.active = activeId;
    }
  };
  window.addEventListener('scroll', onScrollSpy, { passive: true });
}

async function loadVehicles() {
  const cat = $('category').value;
  const q = $('location').value.trim();
  const params = new URLSearchParams();
  if (cat) params.set('category', cat);
  if (activeVehicleType) params.set('vehicleType', activeVehicleType);
  if (q) params.set('q', q);
  if (activeShopId) params.set('shopId', String(activeShopId));
  const qs = params.toString();
  try {
    const r = await fetch(API + '/vehicles' + (qs ? '?' + qs : ''));
    if (!r.ok) throw new Error('Unable to load vehicles');
    vehicles = await r.json();
    renderVehicles();
  } catch (e) {
    $('vehicleCount').textContent = 'Unavailable';
    $('vehicles').innerHTML =
      '<p class="muted">Could not connect to the server. Start the backend and refresh.</p>';
  }
}

async function loadShops() {
  const container = $('shopsList');
  if (!container) return;
  try {
    const r = await fetch(API + '/shops');
    if (!r.ok) return;
    const shops = await r.json();
    container.innerHTML = shops.length
      ? shops.map((s) => `
        <article class="shop-card glass-card">
          <div class="shop-card-top">
            <span class="type-chip">VERIFIED SHOP</span>
            <span class="muted">${Number(s.vehicleCount || 0)} vehicles</span>
          </div>
          <h3>${escapeHtml(s.name)}</h3>
          <p class="muted">${escapeHtml(s.city)}${s.address ? ' · ' + escapeHtml(s.address) : ''}</p>
          <p class="shop-desc">${escapeHtml(s.description || 'Trusted local rental partner.')}</p>
          <button class="ghost-btn small" type="button" onclick="filterByShop(${Number(s.id)})">View fleet ↗</button>
        </article>`).join('')
      : '<p class="muted">No approved rental shops listed yet.</p>';
  } catch (e) {
    container.innerHTML = '<p class="muted">Unable to load rental shops.</p>';
  }
}

window.filterByShop = (shopId) => {
  activeShopId = shopId;
  loadVehicles();
  document.querySelector('#fleet')?.scrollIntoView({ behavior: 'smooth' });
};

document.querySelectorAll('[data-vtype]').forEach((btn) => {
  btn.onclick = () => {
    activeVehicleType = btn.dataset.vtype || '';
    activeShopId = null;
    document.querySelectorAll('[data-vtype]').forEach((b) => b.classList.toggle('active', b === btn));
    loadVehicles();
  };
});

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
          <span class="eyebrow">${escapeHtml(v.vehicleType || 'CAR')} · ${escapeHtml(v.brand)}</span>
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

// Booking modal & server-calculated live price breakdown
const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function updateFarePreview() {
  if (!selectedVehicle) return;
  const start = $('bookPickup').value;
  const end = $('bookReturn').value;
  if (!start || !end || end <= start) {
    $('farePreview').classList.add('hidden');
    return;
  }
  try {
    const r = await fetch(API + '/bookings/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vehicleId: selectedVehicle.id, pickupDate: start, returnDate: end })
    });
    const q = await r.json();
    if (!r.ok) {
      $('farePreview').classList.add('hidden');
      setStatusNote($('bookingMessage'), q.message || 'Invalid dates', 'is-error');
      return;
    }
    $('pbDaysLabel').textContent = `${q.rentalDays} day${q.rentalDays === 1 ? '' : 's'} × ${money(q.dailyRate)}`;
    $('pbSubtotal').textContent = money(q.subtotalAmount);
    $('pbTax').textContent = money(q.taxAmount);
    $('pbFee').textContent = money(q.platformFee);
    $('farePreviewAmount').textContent = money(q.totalAmount);
    $('farePreview').classList.remove('hidden');
    if (!q.available) {
      setStatusNote($('bookingMessage'), 'These dates overlap an existing confirmed booking.', 'is-error');
      $('confirmBookingBtn').disabled = true;
    } else {
      setStatusNote($('bookingMessage'), '');
      $('confirmBookingBtn').disabled = false;
    }
  } catch (e) {
    $('farePreview').classList.add('hidden');
  }
}

$('bookPickup').onchange = () => {
  if ($('bookPickup').value) $('bookReturn').min = $('bookPickup').value;
  updateFarePreview();
};
$('bookReturn').onchange = updateFarePreview;

async function openBooking(id) {
  selectedVehicle = vehicles.find((v) => v.id === id);
  if (!selectedVehicle) return;
  if (!currentUser) {
    window.location.href = './login.html?next=booking';
    return;
  }
  $('bookVehicleId').value = id;
  $('modalVehicleImg').src = selectedVehicle.imageUrl || FALLBACK_CAR;
  $('modalVehicleType').textContent = `${selectedVehicle.vehicleType || 'CAR'} · ${selectedVehicle.category}`;
  $('modalTitle').textContent = `${selectedVehicle.brand} ${selectedVehicle.model}`;
  $('modalSubtitle').textContent = `${selectedVehicle.location || 'Chennai'} · ${money(selectedVehicle.pricePerDay)} / day`;
  $('bookPickup').value = $('pickup').value || '';
  $('bookReturn').value = $('return').value || '';
  $('bookLocation').value = selectedVehicle.location || 'Chennai';
  $('bookReturnLocation').value = selectedVehicle.location || 'Chennai';
  $('bookNotes').value = '';
  $('confirmBookingBtn').disabled = false;
  setStatusNote($('bookingMessage'), '');

  // Load blocked dates
  try {
    const r = await fetch(API + `/bookings/vehicle/${id}/booked-dates`);
    const ranges = r.ok ? await r.json() : [];
    if (ranges.length) {
      $('bookedDatesList').innerHTML = ranges
        .map((x) => `<span class="meta-chip">${escapeHtml(x.pickupDate)} → ${escapeHtml(x.returnDate)} (${escapeHtml(x.status)})</span>`)
        .join('');
      $('bookedDatesBox').classList.remove('hidden');
    } else {
      $('bookedDatesBox').classList.add('hidden');
    }
  } catch (e) {
    $('bookedDatesBox').classList.add('hidden');
  }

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
  const method = document.querySelector('input[name="paymentMethod"]:checked')?.value || 'CASH';
  const body = {
    vehicleId: Number($('bookVehicleId').value),
    pickupDate: $('bookPickup').value,
    returnDate: $('bookReturn').value,
    pickupTime: $('bookPickupTime').value,
    returnTime: $('bookReturnTime').value,
    pickupLocation: $('bookLocation').value.trim(),
    returnLocation: $('bookReturnLocation').value.trim(),
    customerPhone: $('bookPhone').value.trim(),
    notes: $('bookNotes').value.trim(),
    paymentMethod: method
  };
  try {
    const r = await fetch(API + '/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body)
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.message || 'Booking failed');
    $('modal').classList.add('hidden');
    $('bookingFeedback').textContent =
      `Booking ${data.bookingReference || '#' + data.id} submitted (${data.status}). ` +
      `Method: ${data.paymentMethod} (${data.paymentStatus}) · Total: ${money(data.totalAmount)}. Awaiting shop owner approval.`;
    $('bookingFeedback').classList.remove('hidden');
    loadBookings();
    document.querySelector('#myBookings').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    setStatusNote($('bookingMessage'), err.message, 'is-error');
  }
};

window.cancelCustomerBooking = async (id) => {
  if (!confirm('Cancel this booking request?')) return;
  try {
    const r = await fetch(API + `/bookings/${id}/cancel`, { method: 'POST', credentials: 'include' });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(data.message || 'Unable to cancel');
    $('bookingFeedback').textContent = `Booking #${id} cancelled (${data.paymentStatus || ''}).`;
    $('bookingFeedback').classList.remove('hidden');
    loadBookings();
  } catch (err) {
    $('bookingFeedback').textContent = err.message;
    $('bookingFeedback').classList.remove('hidden');
  }
};

window.payOnlineBooking = async (id) => {
  try {
    const r = await fetch(API + '/payments/razorpay/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ bookingId: id })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(data.message || 'Unable to initiate payment');
    $('bookingFeedback').textContent =
      `Razorpay Order ${data.orderId} created for ${data.bookingReference}. Configure checkout.js in production to complete capture.`;
    $('bookingFeedback').classList.remove('hidden');
  } catch (err) {
    $('bookingFeedback').textContent = err.message;
    $('bookingFeedback').classList.remove('hidden');
  }
};

async function loadBookings() {
  if (!currentUser) return;
  try {
    const r = await fetch(API + '/bookings/customer/' + currentUser.id, {
      credentials: 'include'
    });
    if (!r.ok) throw new Error('Unable to load bookings.');
    const rows = await r.json();
    if (!rows.length) {
      $('bookingList').className = 'booking-list glass-card empty-state';
      $('bookingList').textContent = 'No bookings yet. Choose a car or bike above to reserve your first ride.';
      return;
    }
    $('bookingList').className = 'booking-list';
    $('bookingList').innerHTML = rows
      .map((b) => {
        const vehicle = vehicles.find((v) => v.id === b.vehicleId);
        const vehicleLabel = vehicle
          ? `${escapeHtml(vehicle.brand)} ${escapeHtml(vehicle.model)}`
          : `Vehicle #${Number(b.vehicleId)}`;
        const statusLower = String(b.status || 'PENDING_OWNER_APPROVAL').toLowerCase();
        const payLower = String(b.paymentStatus || 'UNPAID').toLowerCase();
        const canCancel = ['PENDING_OWNER_APPROVAL', 'PENDING', 'CONFIRMED'].includes(b.status);
        const canPay = b.paymentMethod === 'ONLINE' && ['PENDING', 'FAILED'].includes(b.paymentStatus) && !['REJECTED', 'CANCELLED'].includes(b.status);
        return `
        <div class="booking-item">
          <div class="booking-main">
            <strong>${escapeHtml(b.bookingReference || 'Booking #' + b.id)} · ${vehicleLabel}</strong>
            <div class="booking-meta">
              ${escapeHtml(b.pickupDate)} ${escapeHtml(b.pickupTime || '')} → ${escapeHtml(b.returnDate)} ${escapeHtml(b.returnTime || '')}
              ${b.pickupLocation ? ' · ' + escapeHtml(b.pickupLocation) : ''}
              · ${escapeHtml(b.paymentMethod || 'CASH')}
            </div>
            ${b.rejectionReason ? `<div class="muted">Reason: ${escapeHtml(b.rejectionReason)}</div>` : ''}
          </div>
          <div class="booking-right">
            <span class="booking-amount">${money(b.totalAmount)}</span>
            <span class="status-badge ${escapeHtml(statusLower)}">${escapeHtml(b.status)}</span>
            <span class="status-badge pay-${escapeHtml(payLower)}">${escapeHtml(b.paymentStatus || 'UNPAID')}</span>
            ${canPay ? `<button class="ghost-btn small" type="button" onclick="payOnlineBooking(${Number(b.id)})">Pay Online</button>` : ''}
            ${canCancel ? `<button class="ghost-btn small danger-btn" type="button" onclick="cancelCustomerBooking(${Number(b.id)})">Cancel</button>` : ''}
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

// Initial bootstrap (verify live backend session if user previously signed in)
try {
  const saved = sessionStorage.getItem('svrpUser') || localStorage.getItem('svrpUser');
  if (saved) {
    currentUser = JSON.parse(saved);
    updateUserUI();
    fetch(API + '/auth/me', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        if (me && me.id) {
          currentUser = me;
          sessionStorage.setItem('svrpUser', JSON.stringify(me));
          updateUserUI();
          loadBookings();
        } else {
          currentUser = null;
          sessionStorage.removeItem('svrpUser');
          localStorage.removeItem('svrpUser');
          updateUserUI();
        }
      })
      .catch(() => {});
  } else {
    updateUserUI();
  }
} catch (e) {
  updateUserUI();
}

loadVehicles();
loadShops();
