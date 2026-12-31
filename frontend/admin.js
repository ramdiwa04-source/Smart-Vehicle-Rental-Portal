const API =
  window.location.port === '8081' || (window.location.protocol.startsWith('http') && window.location.port === '')
    ? '/api'
    : `http://${window.location.hostname || '127.0.0.1'}:8081/api`;

const $ = (id) => document.getElementById(id);

function esc(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function notice(msg, isErr = false) {
  const el = $('adminNotice');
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
    window.location.href = './admin-login.html?error=forbidden';
    throw new Error('Unauthorized');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

$('adminLogoutBtn').onclick = async () => {
  await fetch(API + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
  sessionStorage.removeItem('svrpUser');
  localStorage.removeItem('svrpUser');
  window.location.href = './admin-login.html';
};

async function loadAll() {
  const me = await apiFetch('/auth/me');
  if (me.role !== 'ADMIN') {
    window.location.href = './admin-login.html?error=forbidden';
    return;
  }
  $('adminUserBadge').textContent = me.name;

  const [dash, shops, users, vehicles, bookings] = await Promise.all([
    apiFetch('/admin/dashboard'),
    apiFetch('/admin/shops'),
    apiFetch('/admin/users'),
    apiFetch('/admin/vehicles'),
    apiFetch('/admin/bookings')
  ]);

  $('admCustomers').textContent = dash.totalCustomers;
  $('admOwners').textContent = dash.totalOwners;
  $('admPendingShops').textContent = dash.pendingShops;
  $('admApprovedShops').textContent = dash.approvedShops;
  $('admVehicles').textContent = dash.totalVehicles;
  $('admRevenue').textContent = '₹' + Number(dash.totalRevenue || 0).toLocaleString('en-IN');

  $('adminShopsBody').innerHTML = (shops || []).length
    ? shops.map((s) => `
      <tr>
        <td><strong>${esc(s.name)}</strong><div class="muted">Owner #${Number(s.ownerId)} · ${esc(s.phone || '')}</div></td>
        <td>${esc(s.city)}</td>
        <td>${esc(s.licenseNumber || '—')}${s.documentUrl ? ` · <a class="amber-link" href="${esc(s.documentUrl)}" target="_blank" rel="noopener">Document ↗</a>` : ''}</td>
        <td><span class="status-badge ${esc(String(s.status).toLowerCase())}">${esc(s.status)}</span></td>
        <td class="action-cell">
          <button class="ghost-btn small" type="button" onclick="setShopStatus(${Number(s.id)}, 'APPROVED')">Approve</button>
          <button class="ghost-btn small danger-btn" type="button" onclick="setShopStatus(${Number(s.id)}, 'REJECTED')">Reject</button>
        </td>
      </tr>`).join('')
    : '<tr><td colspan="5" class="muted">No rental shops registered yet.</td></tr>';

  $('adminUsersBody').innerHTML = (users || []).map((u) => `
    <tr>
      <td>#${Number(u.id)}</td>
      <td>${esc(u.fullName)}</td>
      <td>${esc(u.email)}</td>
      <td><span class="type-chip">${esc(u.role)}</span></td>
      <td><span class="status-badge ${u.active ? 'approved' : 'cancelled'}">${u.active ? 'Active' : 'Suspended'}</span></td>
      <td>
        ${u.id !== me.id ? `
          <button class="ghost-btn small ${u.active ? 'danger-btn' : ''}" type="button" onclick="toggleUser(${Number(u.id)}, ${!u.active})">
            ${u.active ? 'Suspend' : 'Activate'}
          </button>` : '<span class="muted">You</span>'}
      </td>
    </tr>`).join('');

  $('adminVehiclesBody').innerHTML = (vehicles || []).map((v) => `
    <tr>
      <td><span class="type-chip">${esc(v.vehicleType || 'CAR')}</span></td>
      <td><strong>${esc(v.brand)} ${esc(v.model)}</strong><div class="muted">${esc(v.category)}</div></td>
      <td>${v.shopId ? '#' + Number(v.shopId) : '—'}</td>
      <td>₹${Number(v.pricePerDay).toLocaleString('en-IN')}</td>
      <td><span class="status-badge ${v.available ? 'approved' : 'cancelled'}">${v.available ? 'Available' : 'Hidden'}</span></td>
      <td class="action-cell">
        <button class="ghost-btn small" type="button" onclick="toggleVehicle(${Number(v.id)}, ${!v.available})">${v.available ? 'Hide' : 'Show'}</button>
        <button class="ghost-btn small danger-btn" type="button" onclick="deleteVehicle(${Number(v.id)})">Delete</button>
      </td>
    </tr>`).join('');

  $('adminBookingsBody').innerHTML = (bookings || []).length
    ? bookings.map((b) => `
      <tr>
        <td>#${Number(b.id)}</td>
        <td>Cust #${Number(b.customerId)} · Shop ${b.shopId ? '#' + Number(b.shopId) : '—'}</td>
        <td>${esc(b.pickupDate)} → ${esc(b.returnDate)}</td>
        <td>₹${Number(b.totalAmount).toLocaleString('en-IN')}</td>
        <td><span class="status-badge ${esc(String(b.status).toLowerCase())}">${esc(b.status)}</span></td>
        <td><span class="status-badge ${b.paymentStatus === 'PAID' ? 'approved' : 'pending'}">${esc(b.paymentStatus || 'PENDING')}</span></td>
        <td class="action-cell">
          <button class="ghost-btn small" type="button" onclick="setBooking(${Number(b.id)}, 'APPROVED')">Approve</button>
          <button class="ghost-btn small danger-btn" type="button" onclick="setBooking(${Number(b.id)}, 'REJECTED')">Reject</button>
        </td>
      </tr>`).join('')
    : '<tr><td colspan="7" class="muted">No bookings yet.</td></tr>';
}

window.setShopStatus = async (id, value) => {
  let reason = '';
  if (value === 'REJECTED') {
    reason = prompt('Optional rejection reason:') || '';
  }
  try {
    await apiFetch(`/admin/shops/${id}/status?value=${encodeURIComponent(value)}&reason=${encodeURIComponent(reason)}`, { method: 'PATCH' });
    notice(`Shop #${id} marked ${value}.`);
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

window.toggleUser = async (id, active) => {
  try {
    await apiFetch(`/admin/users/${id}/active?active=${active}`, { method: 'PATCH' });
    notice(`User #${id} ${active ? 'activated' : 'suspended'}.`);
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

window.toggleVehicle = async (id, available) => {
  try {
    await apiFetch(`/admin/vehicles/${id}/availability?available=${available}`, { method: 'PATCH' });
    notice(`Vehicle #${id} updated.`);
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

window.deleteVehicle = async (id) => {
  if (!confirm('Delete this vehicle?')) return;
  try {
    await apiFetch(`/admin/vehicles/${id}`, { method: 'DELETE' });
    notice(`Vehicle #${id} deleted.`);
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

window.setBooking = async (id, value) => {
  try {
    await apiFetch(`/admin/bookings/${id}/status?value=${encodeURIComponent(value)}`, { method: 'PATCH' });
    notice(`Booking #${id} marked ${value}.`);
    loadAll();
  } catch (err) {
    notice(err.message, true);
  }
};

$('refreshAdminBtn').onclick = loadAll;
loadAll().catch(() => {});
