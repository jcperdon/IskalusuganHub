// ---------- Settings ----------
// Use the HTTPS address printed by `dotnet run` ("Now listening on: https://localhost:XXXX"), then add /api
const API = 'https://localhost:7065/api';
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };

// ---------- API helper (reads the backend's { message } or validation errors) ----------
async function api(path, method = 'GET', body) {
  const r = await fetch(API + '/' + path, {method, headers:{'Content-Type':'application/json'}, body: body === undefined ? undefined : JSON.stringify(body)});
  if (!r.ok) {
    let m = r.statusText;
    try { const j = await r.json(); m = j.message || Object.values(j.errors || {}).flat().join(' ') || j.title || m; } catch {}
    throw new Error(m);
  }
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

// ---------- Helpers ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const full = p => p.firstName + ' ' + p.lastName;
const fmtDT = s => new Date(s).toLocaleString([], {dateStyle:'medium', timeStyle:'short'});
const yn = b => b ? 'Yes' : 'No';
const ST = ['Scheduled', 'Completed', 'Cancelled'];
const stName = s => typeof s === 'number' ? ST[s] : s;           // the API sends the enum as a number
const toLocalInput = s => { const d = new Date(s); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const f = (k, l, t = 'text', x = {}) => ({k, l, t, ...x});
let cache = {}, cur = 'dashboard', editing = null;

const opts = k => ({
  patients: () => cache.patients.map(p => [p.id, full(p)]),
  staff: () => cache.staff.filter(s => s.isActive).map(s => [s.id, full(s) + ' (' + s.role + ')']),
  services: () => cache.servicetypes.filter(s => s.isActive).map(s => [s.id, s.name + ' (' + s.durationMinutes + ' min)']),
  medicines: () => cache.medicines.filter(m => m.isActive).map(m => [m.id, m.name + (m.strength ? ' ' + m.strength : '') + ' — stock ' + m.stockQuantity]),
  completed: () => cache.consultations.filter(c => stName(c.status) === 'Completed').map(c => [c.id, c.patientName + ' — ' + fmtDT(c.scheduledAt)])
})[k]();

// ---------- Screens: cols = [label, fn(row)]; fields match the backend request records ----------
const edDel = () => [['edit', 'Edit'], ['del', 'Delete']], ed = () => [['edit', 'Edit']];
const R = {
  patients: {label:'Patients', one:'patient', acts: edDel,
    cols:[['Name', full], ['Sex', r => r.sex || '—'], ['Birth date', r => r.dateOfBirth || '—'], ['Contact', r => r.contactNumber || '—'], ['Email', r => r.email || '—']],
    fields:[f('firstName','First name'), f('lastName','Last name'), f('sex','Sex','select',{o:['Female','Male','Other'],opt:1}), f('dateOfBirth','Date of birth','date',{opt:1}),
      f('contactNumber','Contact number','text',{opt:1}), f('email','Email','email',{opt:1}), f('address','Address','text',{opt:1})]},
  staff: {label:'Staff', one:'staff member', acts: ed,
    cols:[['Name', full], ['Role', r => r.role], ['Contact', r => r.contactNumber || '—'], ['Active', r => yn(r.isActive)]],
    fields:[f('firstName','First name'), f('lastName','Last name'), f('role','Role','text',{d:'Health Worker'}), f('contactNumber','Contact number','text',{opt:1}), f('isActive','Active','check',{d:true})]},
  servicetypes: {label:'Services', one:'service', acts: ed,
    cols:[['Service', r => r.name], ['Description', r => r.description || '—'], ['Minutes', r => r.durationMinutes], ['Active', r => yn(r.isActive)]],
    fields:[f('name','Name'), f('description','Description','text',{opt:1}), f('durationMinutes','Duration (minutes)','number',{d:30,min:5,max:240}), f('isActive','Active','check',{d:true})]},
  consultations: {label:'Appointments', one:'appointment', verb:'Book',
    acts: r => stName(r.status) === 'Scheduled' ? [['complete','Complete'], ['edit','Reschedule'], ['cancel','Cancel']] : [],
    cols:[['When', r => fmtDT(r.scheduledAt)], ['Patient', r => r.patientName], ['Service', r => r.serviceType], ['Staff', r => r.staffName],
      ['Status', r => ({h:'<span class="st ' + stName(r.status) + '">' + stName(r.status) + '</span>'})], ['Notes', r => r.notes || '—']],
    fields:[f('patientId','Patient','ref',{o:'patients'}), f('serviceTypeId','Service','ref',{o:'services'}), f('staffMemberId','Staff','ref',{o:'staff'}), f('scheduledAt','Date and time','datetime-local')],
    edit:[f('scheduledAt','New date and time','datetime-local'), f('notes','Notes','textarea',{opt:1})]},
  medicines: {label:'Medicines', one:'medicine', acts: () => [['restock','Restock'], ['edit','Edit']],
    cols:[['Medicine', r => r.name + (r.strength ? ' ' + r.strength : '')], ['Unit', r => r.unit || '—'],
      ['Stock', r => r.stockQuantity <= r.lowStockThreshold ? {h:'<span class="bad">' + r.stockQuantity + ' (low)</span>'} : r.stockQuantity],
      ['Expires', r => r.expirationDate < day(0) ? {h:'<span class="bad">' + esc(r.expirationDate) + ' (expired)</span>'} : r.expirationDate], ['Active', r => yn(r.isActive)]],
    fields:[f('name','Name'), f('strength','Strength','text',{opt:1}), f('unit','Unit','text',{opt:1}), f('stockQuantity','Stock quantity','number',{min:0}),
      f('lowStockThreshold','Low-stock limit','number',{d:10,min:0}), f('expirationDate','Expiration date','date'), f('isActive','Active','check',{d:true})]},
  medicinedispenses: {label:'Dispensing', one:'dispensing', verb:'Record', acts: () => [],
    cols:[['Date', r => fmtDT(r.dispensedAtUtc + 'Z')], ['Patient', r => r.patientName], ['Medicine', r => r.medicine], ['Qty', r => r.quantity], ['Instructions', r => r.instructions || '—']],
    fields:[f('consultationId','Completed appointment','ref',{o:'completed'}), f('medicineId','Medicine','ref',{o:'medicines'}), f('quantity','Quantity','number',{min:1}), f('instructions','Instructions','text',{opt:1})]}
};

async function load() {
  const ks = Object.keys(R), inc = {staff:'?includeInactive=true', servicetypes:'?includeInactive=true', medicines:'?includeInactive=true'};
  const [all, dash] = await Promise.all([Promise.all(ks.map(k => api(k + (inc[k] || '')))), api('dashboard')]);
  ks.forEach((k, i) => cache[k] = all[i]);
  cache.dashboard = dash;
}

// ---------- Rendering ----------
const cell = v => v && v.h ? v.h : esc(v);
function render() {
  cur = location.hash.slice(1) || 'dashboard';
  if (cur !== 'dashboard' && !R[cur]) cur = 'dashboard';
  const r = R[cur];
  $('nav').innerHTML = ['dashboard', ...Object.keys(R)].map(k => '<a href="#' + k + '" class="' + (k === cur ? 'on' : '') + '">' + (k === 'dashboard' ? 'Dashboard' : R[k].label) + '</a>').join('');
  $('title').textContent = r ? r.label : 'Dashboard';
  $('addBtn').hidden = $('q').hidden = !r;
  if (r) { $('addBtn').textContent = (r.verb || 'Add') + ' ' + r.one; table(r); } else dash();
}
function table(r) {
  const q = $('q').value.toLowerCase();
  const rows = cache[cur].filter(x => r.cols.map(c => cell(c[1](x))).join(' ').toLowerCase().includes(q));
  $('view').innerHTML = rows.length
    ? '<div class="table-responsive"><table class="table"><thead><tr>' + r.cols.map(c => '<th>' + c[0] + '</th>').join('') + '<th></th></tr></thead><tbody>' +
      rows.map(x => '<tr>' + r.cols.map(c => '<td>' + cell(c[1](x)) + '</td>').join('') + '<td class="act">' +
        r.acts(x).map(([a, l]) => '<button data-a="' + a + '" data-id="' + x.id + '">' + l + '</button>').join('') + '</td></tr>').join('') + '</tbody></table></div>'
    : '<p class="empty">No ' + r.label.toLowerCase() + ' found.</p>';
}
function dash() {
  const d = cache.dashboard, t = day(0), ms = cache.medicines.filter(m => m.isActive);
  const today = cache.consultations.filter(c => stName(c.status) === 'Scheduled' && new Date(c.scheduledAt).toDateString() === new Date().toDateString());
  const list = (arr, fn) => arr.length ? '<ul>' + arr.map(fn).join('') + '</ul>' : '<p class="empty">None.</p>';
  const med = (m, x) => '<li>' + esc(m.name + (m.strength ? ' ' + m.strength : '')) + ' <small>' + x + '</small></li>';
  const stat = (n, l) => '<div><b>' + n + '</b>' + l + '</div>';
  $('view').innerHTML = '<div class="stats">' + stat(d.totalPatients, 'patients') + stat(d.todayAppointments, 'appointments today') + stat(d.upcomingAppointments, 'upcoming') +
    stat(d.lowStockMedicines, 'low stock') + stat(d.expiringSoonMedicines, 'expired or expiring') + '</div><div class="cols">' +
    '<section><h3>Today\'s appointments</h3>' + list(today, c => '<li><b>' + new Date(c.scheduledAt).toLocaleTimeString([], {timeStyle:'short'}) + '</b> ' + esc(c.patientName) +
      ' with ' + esc(c.staffName) + '<small>' + esc(c.serviceType) + '</small></li>') + '</section>' +
    '<section><h3>Stock alerts</h3><h4 class="bad">Expired</h4>' + list(ms.filter(m => m.expirationDate < t), m => med(m, 'expired ' + m.expirationDate)) +
    '<h4 class="warn">Expiring within 30 days</h4>' + list(ms.filter(m => m.expirationDate >= t && m.expirationDate <= day(30)), m => med(m, 'expires ' + m.expirationDate)) +
    '<h4 class="warn">Low stock</h4>' + list(ms.filter(m => m.stockQuantity <= m.lowStockThreshold), m => med(m, m.stockQuantity + ' left')) + '</section></div>';
}

// ---------- Forms and actions ----------
const modal = new bootstrap.Modal($('m'));
function input(fd, v) {
  const n = 'name="' + fd.k + '"', req = fd.opt ? '' : ' required';
  if (fd.t === 'check') return '<div class="form-check mt-3"><input class="form-check-input" type="checkbox" id="c_' + fd.k + '" ' + n + (v ? ' checked' : '') + '><label class="form-check-label" for="c_' + fd.k + '">' + fd.l + '</label></div>';
  let inp;
  if (fd.t === 'ref') inp = '<select class="form-select" ' + n + req + '>' + opts(fd.o).map(([id, l]) => '<option value="' + id + '"' + (id == v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
  else if (fd.t === 'select') inp = '<select class="form-select" ' + n + '><option value=""></option>' + fd.o.map(x => '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>';
  else if (fd.t === 'textarea') inp = '<textarea class="form-control" rows="3" ' + n + '>' + esc(v) + '</textarea>';
  else inp = '<input class="form-control" type="' + fd.t + '" ' + n + ' value="' + esc(v) + '"' + req + (fd.min != null ? ' min="' + fd.min + '"' : '') + (fd.max ? ' max="' + fd.max + '"' : '') + '>';
  return '<label class="form-label mt-2">' + fd.l + '</label>' + inp;
}
function form(row) {
  editing = row;
  const r = R[cur], fs = row ? (r.edit || r.fields) : r.fields;
  $('mt').textContent = row ? (r.edit ? 'Reschedule' : 'Edit ' + r.one) : (r.verb || 'Add') + ' ' + r.one;
  $('fb').innerHTML = fs.map(fd => {
    let v = row ? row[fd.k] : fd.d;
    if (fd.t === 'datetime-local' && v) v = toLocalInput(v);
    return input(fd, v ?? '');
  }).join('');
  modal.show();
}
const toast = (m, bad) => {
  $('tb').textContent = m;
  $('t').className = 'toast text-bg-' + (bad ? 'danger' : 'dark');
  bootstrap.Toast.getOrCreateInstance($('t')).show();
};
async function run(fn, ok) {
  try { await fn(); await load(); render(); toast(ok); } catch (e) { toast(e.message, true); }
}
$('f').onsubmit = async e => {
  e.preventDefault();
  const r = R[cur], fs = editing ? (r.edit || r.fields) : r.fields, d = {};
  fs.forEach(fd => {
    const el = e.target.elements[fd.k], v = el.value;
    d[fd.k] = fd.t === 'check' ? el.checked : fd.t === 'datetime-local' ? new Date(v).toISOString()
      : (fd.t === 'number' || fd.t === 'ref') ? (v === '' ? null : Number(v)) : (v.trim() || null);
  });
  try { await api(editing ? cur + '/' + editing.id : cur, editing ? 'PUT' : 'POST', d); modal.hide(); await load(); render(); toast('Saved'); }
  catch (err) { toast(err.message, true); }
};
$('view').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const {a, id} = b.dataset, row = cache[cur].find(x => x.id == id);
  if (a === 'edit') return form(row);
  if (a === 'del') return confirm('Delete this record?') && run(() => api(cur + '/' + id, 'DELETE'), 'Deleted');
  if (a === 'cancel') return confirm('Cancel this appointment?') && run(() => api('consultations/' + id + '/cancel', 'POST'), 'Appointment cancelled');
  if (a === 'complete') {
    const n = prompt('Consultation notes (optional):');
    return n === null ? null : run(() => api('consultations/' + id + '/complete', 'POST', {notes: n.trim() || null}), 'Marked completed');
  }
  if (a === 'restock') {
    const n = Number(prompt('Quantity to add:'));
    if (n > 0) run(() => api('medicines/' + id + '/restock', 'POST', {quantityToAdd: n}), 'Restocked');
  }
};
$('addBtn').onclick = () => form(null);
$('q').oninput = () => R[cur] && table(R[cur]);
window.onhashchange = render;

$('mode').textContent = API;
load().then(render).catch(() => {
  $('view').innerHTML = '<p class="empty">Cannot reach the API at ' + esc(API) + '. Check that the backend is running, that API in app.js matches its HTTPS address, and that this page is served from an allowed origin (http://localhost:5500).</p>';
});
