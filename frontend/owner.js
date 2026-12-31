const API =
  window.location.port === '8081' || (window.location.protocol.startsWith('http') && window.location.port === '')
    ? '/api'
    : `http://${window.location.hostname || '127.0.0.1'}:8081/api`;

const $ = (id) => document.getElementById(id);
let ownerVehicles = [];

function esc(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function notice(msg, isErr = false) {
  const el = $('ownerNotice');
  el.textContent = msg;
  el.classList.toggle('is-error', isErr);
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4500);
}

// Theme sync with <avt-doctordoom>
function applyTheme(isLight) {
  document.body.classList.toggle('light', isLight);
  if ($('themeToggle')) $('themeToggle').checked = !isLight;
  try { localStorage.setItem('svrpTheme', isLight ? 'light' : 'dark'); } catch (e) {}
}
try { applyTheme(localStorage.getItem('svrpTheme') === 'light'); } catch (e) { applyTheme(false); }
$('themeToggle')?.addEventListener('change', (e) => applyTheme(!(e.detail?.checked ?? $('themeToggle').checked)));

async function apiFetch(path, options = {}) {
  const res = await fetch(API + path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  if (res.status === 401 || res.status === 403) {
    window.location.href = './owner-login.html?error=forbidden';
    throw new Error('Unauthorized');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

$('ownerLogoutBtn').onclick = async () => {
  await fetch(API + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
  sessionStorage.removeItem('svrpUser');
  localStorage.removeItem('svrpUser');
  window.location.href = './owner-login.html';
};

async function loadAll() {
  const me = await apiFetch('/auth/me');
  if (me.role !== 'SHOP_OWNER') {
    window.location.href = './owner-login.html?error=forbidden';
    return;
  }
  $('ownerUserBadge').textContent = me.name;

  const [dash, shop, vehicles, bookings] = await Promise.all([
    apiFetch('/owner/dashboard'),
    apiFetch('/owner/shop'),
    apiFetch('/owner/vehicles'),
    apiFetch('/owner/bookings')
  ]);

  $('kpiBookings').textContent = dash.totalBookings ?? dash.bookingCount ?? 0;
  $('kpiPending').textContent = dash.pendingApproval ?? 0;
  $('kpiConfirmed').textContent = dash.confirmedBookings ?? 0;
  $('kpiOngoing').textContent = dash.ongoingRentals ?? 0;
  $('kpiCompleted').textContent = dash.completedRentals ?? 0;
  $('kpiRejected').textContent = dash.rejectedBookings ?? 0;
  $('kpiEarnings').textContent = '₹' + Number(dash.totalEarnings || 0).toLocaleString('en-IN');
  $('kpiPendingCash').textContent = '₹' + Number(dash.pendingCashCollection || 0).toLocaleString('en-IN');

  const status = String(dash.shopStatus || 'NOT_REGISTERED');
  const badge = $('shopStatusBadge');
  badge.textContent = status.replace('_', ' ');
  badge.className = 'status-badge ' + status.toLowerCase();

  if (dash.rejectionReason) {
    $('rejectionNote').textContent = 'Rejection reason: ' + dash.rejectionReason;
    $('rejectionNote').classList.remove('hidden');
  } else {
    $('rejectionNote').classList.add('hidden');
  }

  if (shop && shop.id) {
    $('shopName').value = shop.name || '';
    $('shopCity').value = shop.city || '';
    $('shopPhone').value = shop.phone || '';
    $('shopLicense').value = shop.licenseNumber || '';
    $('shopAddress').value = shop.address || '';
    $('shopDocUrl').value = shop.documentUrl || '';
    $('shopDescription').value = shop.description || '';
    $('saveShopBtn').textContent = status === 'REJECTED' ? 'Resubmit shop for approval →' : 'Update shop details →';
    $('shopForm').dataset.exists = 'true';
  } else {
    $('shopForm').dataset.exists = 'false';
    $('saveShopBtn').textContent = 'Submit shop for approval →';
  }

  ownerVehicles = vehicles || [];
  $('ownerVehiclesBody').innerHTML = ownerVehicles.length
    ? ownerVehicles.map((v) => `
      <tr>
        <td><span class="type-chip">${esc(v.vehicleType || 'CAR')}</span></td>
        <td><strong>${esc(v.brand)} ${esc(v.model)}</strong><div class="muted">${esc(v.fuelType)} · ${esc(v.transmission)} · ${Number(v.seats)} seats</div></td>
        <td>${esc(v.category)}</td>
        <td>₹${Number(v.pricePerDay).toLocaleString('en-IN')}</td>
        <td><span class="status-badge ${v.available ? 'approved' : 'cancelled'}">${v.available ? 'Available' : 'Hidden'}</span></td>
        <td class="action-cell">
          <button class="ghost-btn small" type="button" onclick="editVehicle(${Number(v.id)})">Edit</button>
          <button class="ghost-btn small danger-btn" type="button" onclick="deleteVehicle(${Number(v.id)})">Delete</button>
        </td>
      </tr>`).join('')
    : '<tr><td colspan="6" class="muted">No vehicles added yet. Register your shop first, then add cars or bikes.</td></tr>';

  $('ownerBookingsBody').innerHTML = (bookings || []).length
    ? bookings.map((b) => {
      const st = String(b.status || '').toUpperCase();
      const paySt = String(b.paymentStatus || 'UNPAID').toUpperCase();
      const isPending = st === 'PENDING_OWNER_APPROVAL' || st === 'PENDING';
      const canRecordCash = b.paymentMethod === 'CASH' && paySt !== 'PAID' && ['CONFIRMED', 'ONGOING', 'COMPLETED'].includes(st);
      return `
      <tr>
        <td><strong>${esc(b.bookingReference || '#' + b.id)}</strong><div class="muted">Vehicle #${Number(b.vehicleId)} · ${esc(b.customerPhone || '')}</div><div class="muted">${esc(b.pickupLocation || '')}</div></td>
        <td>${esc(b.pickupDate)} ${esc(b.pickupTime || '')} → ${esc(b.returnDate)} ${esc(b.returnTime || '')}</td>
        <td>₹${Number(b.totalAmount || 0).toLocaleString('en-IN')}<div class="muted">${esc(b.paymentMethod || 'CASH')}</div></td>
        <td><span class="status-badge ${esc(st.toLowerCase())}">${esc(st)}</span></td>
        <td><span class="status-badge ${paySt === 'PAID' ? 'approved' : paySt === 'REFUND_PENDING' ? 'pending' : 'pending'}">${esc(paySt)}</span></td>
        <td class="action-cell">
          ${isPending ? `
            <button class="ghost-btn small" type="button" onclick="setBookingStatus(${Number(b.id)}, 'CONFIRMED')">Accept</button>
            <button class="ghost-btn small danger-btn" type="button" onclick="rejectBooking(${Number(b.id)})">Reject</button>
          ` : ''}
          ${st === 'CONFIRMED' ? `<button class="ghost-btn small" type="button" onclick="setBookingStatus(${Number(b.id)}, 'ONGOING')">Mark Ongoing</button>` : ''}
          ${st === 'ONGOING' ? `<button class="ghost-btn small" type="button" onclick="setBookingStatus(${Number(b.id)}, 'COMPLETED')">Complete</button>` : ''}
          ${canRecordCash ? `<button class="ghost-btn small" type="button" onclick="recordCash(${Number(b.id)})">Record Cash</button>` : ''}
        </td>
      </tr>`;
    }).join('')
    : '<tr><td colspan="6" class="muted">No bookings for your shop yet.</td></tr>';
}

$('shopForm').onsubmit = async (e) => {
  e.preventDefault();
  const body = {
    name: $('shopName').value.trim(),
    city: $('shopCity').value.trim(),
    phone: $('shopPhone').value.trim(),
    licenseNumber: $('shopLicense').value.trim(),
    address: $('shopAddress').value.trim(),
    documentUrl: $('shopDocUrl').value.trim(),
    description: $('shopDescription').value.trim()
  };
  try {
    const exists = $('shopForm').dataset.exists === 'true';
    await apiFetch('/owner/shop', { method: exists ? 'PUT' : 'POST', body: JSON.stringify(body) });
    notice(exists ? 'Shop details updated.' : 'Shop submitted! Waiting for Admin approval.');
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

function resetVehicleForm() {
  $('vehicleForm').reset();
  $('editVehicleId').value = '';
  $('vAvailable').checked = true;
  $('vSeats').value = 5;
  $('vehicleFormTitle').textContent = 'Add car or bike';
  $('saveVehicleBtn').textContent = 'Save vehicle →';
  $('cancelEditBtn').classList.add('hidden');
}

$('cancelEditBtn').onclick = resetVehicleForm;

window.editVehicle = (id) => {
  const v = ownerVehicles.find((x) => x.id === id);
  if (!v) return;
  $('editVehicleId').value = v.id;
  $('vType').value = v.vehicleType || 'CAR';
  $('vBrand').value = v.brand || '';
  $('vModel').value = v.model || '';
  $('vCategory').value = v.category || '';
  $('vFuel').value = v.fuelType || 'Petrol';
  $('vTransmission').value = v.transmission || 'Manual';
  $('vSeats').value = v.seats || 5;
  $('vPrice').value = v.pricePerDay || '';
  $('vLocation').value = v.location || '';
  $('vImage').value = v.imageUrl || '';
  $('vAvailable').checked = Boolean(v.available);
  $('vehicleFormTitle').textContent = 'Edit vehicle #' + v.id;
  $('saveVehicleBtn').textContent = 'Update vehicle →';
  $('cancelEditBtn').classList.remove('hidden');
  $('vehicleForm').scrollIntoView({ behavior: 'smooth' });
};

window.deleteVehicle = async (id) => {
  if (!confirm('Delete this vehicle from your shop?')) return;
  try {
    await apiFetch('/owner/vehicles/' + id, { method: 'DELETE' });
    notice('Vehicle deleted.');
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

window.setBookingStatus = async (id, value, reason = '') => {
  try {
    await apiFetch(`/owner/bookings/${id}/status?value=${encodeURIComponent(value)}&reason=${encodeURIComponent(reason)}`, { method: 'PATCH' });
    notice(`Booking #${id} marked ${value}.`);
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

window.rejectBooking = (id) => {
  const reason = prompt('Reason for rejecting this booking:');
  if (reason === null) return;
  window.setBookingStatus(id, 'REJECTED', reason);
};

window.recordCash = async (id) => {
  const ref = prompt('Optional cash receipt reference (leave blank to auto-generate):') || '';
  try {
    const res = await apiFetch(`/owner/bookings/${id}/cash-payment`, {
      method: 'POST',
      body: JSON.stringify({ paymentReference: ref })
    });
    notice(`Cash recorded (${res.paymentReference}). Payment is now PAID.`);
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

$('vehicleForm').onsubmit = async (e) => {
  e.preventDefault();
  const id = $('editVehicleId').value;
  const body = {
    vehicleType: $('vType').value,
    brand: $('vBrand').value.trim(),
    model: $('vModel').value.trim(),
    category: $('vCategory').value.trim(),
    fuelType: $('vFuel').value,
    transmission: $('vTransmission').value,
    seats: Number($('vSeats').value),
    pricePerDay: Number($('vPrice').value),
    location: $('vLocation').value.trim(),
    imageUrl: $('vImage').value.trim(),
    available: $('vAvailable').checked
  };
  try {
    await apiFetch(id ? `/owner/vehicles/${id}` : '/owner/vehicles', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(body)
    });
    notice(id ? 'Vehicle updated.' : 'Vehicle added to your shop.');
    resetVehicleForm();
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

$('refreshOwnerBtn').onclick = loadAll;
loadAll().catch(() => {});
