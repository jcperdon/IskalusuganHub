// Connects the six pages in frontend/public to the API.
const API = 'https://localhost:7065/api';

async function api(path, method = 'GET', body) {
  const r = await fetch(`${API}/${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!r.ok) throw new Error(data?.message || Object.values(data?.errors || {}).flat().join(' ') || data?.title || r.statusText);
  return data;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const main = document.querySelector('main');
const full = p => `${p.firstName} ${p.lastName}`;
const day = (d = new Date()) => d.toLocaleDateString('en-CA');
const when = s => new Date(s).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const localInput = s => { const d = new Date(s); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const STATUS = ['Scheduled', 'Completed', 'Cancelled'];
const status = c => typeof c.status === 'number' ? STATUS[c.status] : c.status;
const badge = (text, n) => `<span class="badge${n ? '-' + n : ''}">${text}</span>`; // '' amber, 2 pink, 3 red, 4 green
const statusBadge = c => badge(status(c), { Scheduled: 2, Completed: 4, Cancelled: 3 }[status(c)]);
const medName = m => [m.name, m.strength].filter(Boolean).join(' ');
const stock = m => {
  const soon = new Date(); soon.setDate(soon.getDate() + 30);
  if (m.expirationDate < day()) return badge('Expired', 3);
  if (m.stockQuantity <= m.lowStockThreshold) return badge('Low stock');
  return m.expirationDate <= day(soon) ? badge('Expiring soon') : badge('In stock', 4);
};

let actions = [];
const button = (label, fn) => `<button type="button" class="btn-2" data-action="${actions.push(fn) - 1}">${label}</button>`;
const row = (title, sub, end = '') => `<div class="row"><div class="box-11"><strong>${esc(title)}</strong><div class="box-12">${esc(sub)}</div></div>${end}</div>`;
const card = (title, html) => `<section class="card"><h2 class="heading-2">${title}</h2>${html || '<p>Nothing here yet.</p>'}</section>`;
const layout = (left, right) => { main.innerHTML = `<div class="box-6"><div class="box-7">${left}</div><div class="box-13">${right}</div></div>`; };
const showError = e => main.insertAdjacentHTML('afterbegin', `<p role="alert" class="text">${esc(e.message === 'Failed to fetch' ? 'Cannot reach the API. Is dotnet run still open?' : e.message)}</p>`);
main.addEventListener('click', async e => {
  const b = e.target.closest('[data-action]');
  if (b) try { await actions[b.dataset.action](); } catch (err) { showError(err); scrollTo(0, 0); }
});

// Field: [name, label, type, options]. Types ending in "?" are optional.
function control([name, label, type = 'text', options], values) {
  const kind = type.replace('?', ''), required = type.endsWith('?') ? '' : 'required', v = values[name] ?? '';
  const input = kind === 'select'
    ? `<select class="input" name="${name}" ${required}><option value="">Choose…</option>${options.map(([id, text]) => `<option value="${esc(id)}" ${String(id) === String(v) ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select>`
    : `<input class="input" name="${name}" type="${kind}" value="${esc(v)}" ${required} ${kind === 'number' ? 'min="0"' : ''}>`;
  return `<label class="field">${label}${input}</label>`;
}
function formCard(id, title, fields, submit, values = {}) {
  return `<section class="card" id="${id}"><h2 class="heading-2">${title}</h2><form style="display:flex;flex-direction:column;gap:14px">${fields.map(f => control(f, values)).join('')}<p role="alert" class="text" hidden></p><button class="btn">${submit}</button></form></section>`;
}
function onSubmit(id, save) {
  const form = document.querySelector(`#${id} form`);
  form.onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v === '' ? null : v]));
    for (const i of form.querySelectorAll('[type=number], select[name$=Id]')) data[i.name] = Number(data[i.name]);
    if ('isActive' in data) data.isActive = data.isActive === 'true';
    try { await save(data); await render(); }
    catch (err) { const p = form.querySelector('[role=alert]'); p.textContent = err.message; p.hidden = false; }
  };
}
const activeField = ['isActive', 'Active', 'select', [['true', 'Yes'], ['false', 'No']]];

// A list beside an add form; "Edit" turns the form into an edit form.
function editor(id, path, noun, fields, item) {
  const values = item || { isActive: true };
  return [formCard(id, `${item ? 'Edit' : 'Add'} ${noun}`, fields, 'Save', values) + (item ? button('Cancel editing', render) : ''),
    () => onSubmit(id, d => api(item ? `${path}/${item.id}` : path, item ? 'PUT' : 'POST', { ...values, ...d }))];
}

const pages = {
  async index() {
    const [d, all, meds] = await Promise.all([api('dashboard'), api('consultations'), api('medicines')]);
    const today = all.filter(c => day(new Date(c.scheduledAt)) === day() && status(c) !== 'Cancelled');
    const done = today.filter(c => status(c) === 'Completed').length;
    const stats = [[today.length, 'Appointments today', 'appointments'], [d.totalPatients, 'Patients', 'patients'], [d.lowStockMedicines, 'Low-stock medicines', 'medicines'], [d.expiringSoonMedicines, 'Expired or expiring', 'medicines']];
    const next = all.filter(c => status(c) === 'Scheduled').slice(0, 5);
    const alerts = meds.filter(m => !stock(m).includes('In stock'));
    main.innerHTML = `<div class="box-3">${stats.map(([n, label, to], i) => `<a href="${to}.html" class="stat${i ? '-2' : ''}"><div class="box-4">${n}</div><div class="box-5">${label}</div></a>`).join('')}</div>
      <div class="box-6"><div class="box-7"><div class="box-8"><div class="ring" style="background:conic-gradient(#35d07f 0 ${today.length ? done / today.length * 100 : 0}%,#a86b6e 0)"><div class="box-9">${done}/${today.length}</div></div><div class="box-10"><h2 class="heading">Today’s consultations</h2><div>${done} completed, ${today.length - done} still open</div></div></div>
      ${card('Up next', next.map(c => row(c.patientName, `${when(c.scheduledAt)}, ${c.serviceType}`, statusBadge(c))).join(''))}</div>
      <div class="box-13">${card('Stock alerts', alerts.map(m => row(medName(m), `${m.stockQuantity} left, expires ${m.expirationDate}`, stock(m))).join(''))}</div></div>`;
  },

  async patients(item, search = '') {
    const list = await api(`patients?search=${encodeURIComponent(search)}`);
    const [form, bind] = editor('patient', 'patients', 'patient', [['firstName', 'First name'], ['lastName', 'Last name'], ['sex', 'Sex', 'select?', [['Female', 'Female'], ['Male', 'Male']]], ['dateOfBirth', 'Birth date', 'date?'], ['contactNumber', 'Contact number', 'tel?'], ['email', 'Email', 'email?'], ['address', 'Address', 'text?']], item);
    const rows = list.map(p => row(full(p), p.contactNumber || 'No contact number', button('Edit', () => render(p, search)) + button('Delete', async () => {
      if (confirm(`Delete ${full(p)}?`)) { await api(`patients/${p.id}`, 'DELETE'); await render(); }
    }))).join('');
    layout(card('Patients', `<form id="find"><input class="input" name="q" aria-label="Search patients" placeholder="Search name or number, then press Enter" value="${esc(search)}" style="width:100%;box-sizing:border-box"></form>${rows || '<p>No patients found.</p>'}`), form);
    document.getElementById('find').onsubmit = e => { e.preventDefault(); render(undefined, e.target.q.value).catch(showError); };
    bind();
  },

  async appointments(item) {
    const [list, patients, staff, services] = await Promise.all(['consultations', 'patients', 'staff', 'servicetypes'].map(p => api(p)));
    const rows = list.map(c => row(`${when(c.scheduledAt)} · ${c.patientName}`, [c.serviceType, c.staffName, c.notes].filter(Boolean).join(', '),
      status(c) !== 'Scheduled' ? statusBadge(c) :
        button('Complete', async () => { const notes = prompt('Consultation notes', c.notes || ''); if (notes !== null) { await api(`consultations/${c.id}/complete`, 'POST', { notes }); await render(); } }) +
        button('Reschedule', () => render(c)) +
        button('Cancel', async () => { if (confirm('Cancel this appointment?')) { await api(`consultations/${c.id}/cancel`, 'POST'); await render(); } }))).join('');
    const time = ['scheduledAt', 'Date and time', 'datetime-local'];
    const form = item
      ? formCard('book', `Reschedule ${esc(item.patientName)}`, [time], 'Save new time', { scheduledAt: localInput(item.scheduledAt) }) + button('Stop rescheduling', render)
      : formCard('book', 'Book appointment', [['patientId', 'Patient', 'select', patients.map(p => [p.id, full(p)])], ['serviceTypeId', 'Service', 'select', services.map(s => [s.id, `${s.name} (${s.durationMinutes} min)`])], ['staffMemberId', 'Staff', 'select', staff.map(s => [s.id, full(s)])], time], 'Book appointment');
    layout(card('Appointments', rows), form);
    onSubmit('book', d => {
      d.scheduledAt = new Date(d.scheduledAt).toISOString();
      return item ? api(`consultations/${item.id}`, 'PUT', { ...d, notes: item.notes }) : api('consultations', 'POST', d);
    });
  },

  async medicines(item) {
    const list = await api('medicines?includeInactive=true');
    const [form, bind] = editor('medicine', 'medicines', 'medicine', [['name', 'Name'], ['strength', 'Strength', 'text?'], ['unit', 'Unit', 'text?'], ['stockQuantity', 'Quantity', 'number'], ['lowStockThreshold', 'Low-stock level', 'number'], ['expirationDate', 'Expiry date', 'date'], activeField], item);
    layout(card('Inventory', list.map(m => row(medName(m), `${m.stockQuantity} ${m.unit || ''}, expires ${m.expirationDate}${m.isActive ? '' : ', inactive'}`,
      stock(m) + button('Edit', () => render(m)) + button('Restock', async () => {
        const n = Number(prompt(`How many to add to ${medName(m)}?`));
        if (n > 0) { await api(`medicines/${m.id}/restock`, 'POST', { quantityToAdd: n }); await render(); }
      }))).join('')), form);
    bind();
  },

  async dispensing() {
    const [history, consultations, meds] = await Promise.all(['medicinedispenses', 'consultations?status=Completed', 'medicines'].map(p => api(p)));
    layout(card('Dispensing history', history.map(h => row(`${h.medicine}, ${h.quantity}`, `${h.patientName}, ${when(h.dispensedAtUtc.replace(/Z?$/, 'Z'))}`, badge('Dispensed', 4))).join('')),
      formCard('give', 'New dispensing', [['consultationId', 'Completed consultation', 'select', consultations.map(c => [c.id, `${c.patientName}, ${when(c.scheduledAt)}`])], ['medicineId', 'Medicine', 'select', meds.map(m => [m.id, `${medName(m)} (${m.stockQuantity} left)`])], ['quantity', 'Quantity', 'number'], ['instructions', 'Instructions', 'text?']], 'Dispense medicine'));
    onSubmit('give', d => api('medicinedispenses', 'POST', d));
  },

  async staff(edit) {
    const [staff, services] = await Promise.all([api('staff?includeInactive=true'), api('servicetypes?includeInactive=true')]);
    const [sForm, bindStaff] = editor('person', 'staff', 'staff member', [['firstName', 'First name'], ['lastName', 'Last name'], ['role', 'Role'], ['contactNumber', 'Contact number', 'tel?'], activeField], edit?.role ? edit : null);
    const [vForm, bindService] = editor('service', 'servicetypes', 'service', [['name', 'Service name'], ['description', 'Description', 'text?'], ['durationMinutes', 'Duration in minutes', 'number'], activeField], edit?.durationMinutes ? edit : null);
    layout(card('Health staff', staff.map(s => row(full(s), s.role + (s.isActive ? '' : ', inactive'), button('Edit', () => render(s)))).join('')) +
      card('Services', services.map(s => row(s.name, `${s.durationMinutes} minutes${s.isActive ? '' : ', inactive'}`, button('Edit', () => render(s)))).join('')), sForm + vForm);
    bindStaff(); bindService();
  }
};

const page = location.pathname.split('/').pop().replace('.html', '') || 'index';
async function render(...args) { actions = []; await pages[page](...args); }
main.innerHTML = '<p>Loading…</p>';
render().catch(e => { main.innerHTML = ''; showError(e); });
