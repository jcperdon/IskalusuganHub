const API = 'http://localhost:5016/api/patient-portal';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const dateTime = value => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = value => new Date(`${value}T00:00:00`).toLocaleDateString([], { dateStyle: 'medium' });
const localValue = date => { const adjusted = new Date(date); adjusted.setMinutes(adjusted.getMinutes() - adjusted.getTimezoneOffset()); return adjusted.toISOString().slice(0, 16); };
const state = value => typeof value === 'number' ? ['Scheduled', 'Completed', 'Cancelled'][value] : value;
const main = document.querySelector('#patient-content');

async function request(url, options = {}) {
  let response;
  try { response = await fetch(url, { credentials: 'include', ...options }); }
  catch { throw new Error('Cannot reach the clinic server. Check that it is running and try again.'); }
  if (response.status === 401 || response.status === 403) {
    location.replace('/login.html?role=Patient');
    throw new Error('Please sign in again.');
  }
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!response.ok) throw new Error(data?.message || data?.title || `Request failed (HTTP ${response.status}).`);
  return data;
}
const get = path => request(`${API}/${path}`);
const post = (path, body) => request(`${API}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function section(title, rows) { return `<section class="portal-card"><h2>${title}</h2>${rows || '<p class="portal-empty">No records to show yet.</p>'}</section>`; }
function changeForm(appointments, services, changes) {
  const pending = new Set(changes.filter(change => change.status === 'Pending').map(change => change.consultationId));
  const available = appointments.filter(item => state(item.status) === 'Scheduled' && !pending.has(item.id));
  if (!available.length) return section('Request an appointment change', '<p class="portal-empty">You have no scheduled appointments available for a new change request. Pending requests are being reviewed by the clinic.</p>');
  return `<section class="portal-card"><h2>Request an appointment change</h2><p class="portal-empty">Choose a new time or appointment type. Clinic staff will review the request and confirm the change.</p><form id="change-form" class="patient-request-form" novalidate>
    <label class="field">Appointment<select class="input" name="consultationId" required><option value="">Choose an appointment</option>${available.map(item => `<option value="${item.id}">${esc(item.serviceType)} · ${dateTime(item.scheduledAt)}</option>`).join('')}</select><span class="field-error" data-for="consultationId" hidden></span></label>
    <label class="field">Requested appointment type<select class="input" name="serviceTypeId" required><option value="">Choose a type</option>${services.map(item => `<option value="${item.id}">${esc(item.name)} (${item.durationMinutes} min)</option>`).join('')}</select><span class="field-error" data-for="serviceTypeId" hidden></span></label>
    <label class="field">Requested date and time<input class="input" type="datetime-local" name="requestedAt" min="${localValue(Date.now() + 60000)}" required><span class="field-error" data-for="requestedAt" hidden></span></label>
    <label class="field">Reason (optional)<textarea class="input" name="reason" maxlength="500" rows="3"></textarea><span class="field-error" data-for="reason" hidden></span></label>
    <p class="patient-form-message" role="alert" hidden></p><button class="btn" type="submit">Send change request</button>
  </form></section>`;
}

function passwordForm() {
  return `<section class="portal-card"><h2>Change password</h2><p class="portal-empty">Use at least 8 characters and keep your password private.</p><form id="password-form" class="patient-request-form" novalidate>
    <label class="field">Current password<input class="input" type="password" name="currentPassword" autocomplete="current-password" required maxlength="200"><span class="field-error" data-for="currentPassword" hidden></span></label>
    <label class="field">New password<input class="input" type="password" name="newPassword" autocomplete="new-password" minlength="8" required maxlength="200"><span class="field-error" data-for="newPassword" hidden></span></label>
    <label class="field">Confirm new password<input class="input" type="password" name="confirmPassword" autocomplete="new-password" minlength="8" required maxlength="200"><span class="field-error" data-for="confirmPassword" hidden></span></label>
    <p class="patient-form-message" role="alert" hidden></p><p class="patient-success" role="status" hidden></p><button class="btn" type="submit">Update password</button>
  </form></section>`;
}

function bindPasswordForm() {
  const form = document.querySelector('#password-form');
  form.addEventListener('input', event => {
    const error = event.target.name && form.querySelector(`[data-for="${CSS.escape(event.target.name)}"]`);
    if (error) { error.hidden = true; error.textContent = ''; }
    form.querySelector('.patient-form-message').hidden = true;
    form.querySelector('.patient-success').hidden = true;
  });
  form.onsubmit = async event => {
    event.preventDefault();
    const message = form.querySelector('.patient-form-message');
    const success = form.querySelector('.patient-success');
    message.hidden = true;
    success.hidden = true;
    form.querySelectorAll('.field-error').forEach(field => { field.hidden = true; field.textContent = ''; });
    if (!form.reportValidity()) return;
    const currentPassword = form.elements.currentPassword.value;
    const newPassword = form.elements.newPassword.value;
    if (newPassword !== form.elements.confirmPassword.value) {
      const field = form.querySelector('[data-for="confirmPassword"]');
      field.textContent = 'The new passwords do not match.';
      field.hidden = false;
      form.elements.confirmPassword.focus();
      return;
    }
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const result = await request('http://localhost:5016/api/auth/change-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      form.reset();
      success.textContent = result.message || 'Password changed successfully.';
      success.hidden = false;
    } catch (error) {
      message.textContent = error.message;
      message.hidden = false;
    } finally { if (submit.isConnected) submit.disabled = false; }
  };
}

async function load() {
  const [patient, appointments, dispenses, medicines, services, changes] = await Promise.all([
    'me', 'appointments', 'dispenses', 'medicines', 'services', 'change-requests'
  ].map(get));
  document.querySelector('#patient-name').textContent = patient.firstName;
  document.querySelector('#patient-number').textContent = patient.patientNumber;
  const apptRows = appointments.map(item => `<div class="portal-row"><b>${esc(item.serviceType)} · ${dateTime(item.scheduledAt)}</b><small>With ${esc(item.staffName)} · <span class="portal-pill">${esc(state(item.status))}</span>${item.notes && state(item.status) === 'Completed' ? `<br>${esc(item.notes)}` : ''}</small></div>`).join('');
  const dispenseRows = dispenses.map(item => `<div class="portal-row"><b>${esc(item.medicine)} · ${item.quantity} dispensed</b><small>${dateTime(item.dispensedAtUtc)}${item.instructions ? `<br>${esc(item.instructions)}` : ''}</small></div>`).join('');
  const medicineRows = medicines.map(item => `<div class="portal-row"><b>${esc([item.name, item.strength].filter(Boolean).join(' '))}</b><small>${item.stockQuantity} ${esc(item.unit || 'units')} available · Expires ${dateOnly(item.expirationDate)}</small></div>`).join('');
  const changeRows = changes.map(item => `<div class="portal-row"><b>${esc(item.status)} · ${esc(item.currentServiceType)} → ${esc(item.requestedServiceType)}</b><small>${dateTime(item.currentScheduledAt)} → ${dateTime(item.requestedAt)}${item.reason ? `<br>Your note: ${esc(item.reason)}` : ''}${item.staffResponse ? `<br>Clinic response: ${esc(item.staffResponse)}` : ''}</small></div>`).join('');
  main.innerHTML = `<div class="patient-grid">${section('My appointments', apptRows)}${section('My medicine history', dispenseRows)}${section('Available medicine stock', medicineRows)}${section('My change requests', changeRows)}</div><div class="patient-followup">${changeForm(appointments, services, changes)}${passwordForm()}</div>`;
  bindPasswordForm();
  const form = document.querySelector('#change-form');
  if (!form) return;
  form.addEventListener('input', event => {
    const field = event.target.name && form.querySelector(`[data-for="${CSS.escape(event.target.name)}"]`);
    if (field) { field.hidden = true; field.textContent = ''; }
    form.querySelector('.patient-form-message').hidden = true;
  });
  form.onsubmit = async event => {
    event.preventDefault();
    const message = form.querySelector('.patient-form-message');
    message.hidden = true;
    form.querySelectorAll('.field-error').forEach(field => { field.hidden = true; field.textContent = ''; });
    if (!form.reportValidity()) return;
    const requestedAt = new Date(form.elements.requestedAt.value);
    if (requestedAt <= new Date()) {
      const field = form.querySelector('[data-for="requestedAt"]');
      field.textContent = 'Choose a future date and time.';
      field.hidden = false;
      form.elements.requestedAt.focus();
      return;
    }
    const consultationId = Number(form.elements.consultationId.value);
    const serviceTypeId = Number(form.elements.serviceTypeId.value);
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await post(`appointments/${consultationId}/change-requests`, {
        serviceTypeId, requestedAt: requestedAt.toISOString(), reason: form.elements.reason.value.trim() || null
      });
      await load();
      main.insertAdjacentHTML('afterbegin', '<p class="patient-success" role="status">Change request sent. The clinic will review it.</p>');
    } catch (error) {
      message.textContent = error.message;
      message.hidden = false;
    } finally {
      if (submit.isConnected) submit.disabled = false;
    }
  };
}

document.querySelector('#logout').onclick = async () => { try { await fetch('http://localhost:5016/api/auth/logout', { method: 'POST', credentials: 'include' }); } catch {} finally { location.replace('/'); } };
load().catch(error => { main.innerHTML = `<p class="login-error">${esc(error.message)}</p>`; });
