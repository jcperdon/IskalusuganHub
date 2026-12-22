// Connects the six pages in frontend/public to the API.
const API = '/api';

async function requireAdmin() {
  let response;
  try { response = await fetch('http://localhost:5016/api/auth/me', { credentials: 'include' }); }
  catch { throw new Error('Cannot reach the clinic server. Check that it is running and try again.'); }
  if (response.status === 401) { location.replace('/login.html?role=Staff'); throw new Error('Sign in as clinic staff to continue.'); }
  if (!response.ok) throw new Error(`Could not verify your sign-in (HTTP ${response.status}). Try refreshing the page.`);
  let account;
  try { account = await response.json(); }
  catch { throw new Error('The clinic returned an unreadable sign-in response. Refresh the page and try again.'); }
  if (!['Admin', 'Staff'].includes(account.role)) { location.replace('/login.html?role=Staff'); throw new Error('This page is for clinic staff.'); }
  if (account.role === 'Staff') document.querySelectorAll('.nav a[href="staff.html"]').forEach(link => link.hidden = true);
  const nav = document.querySelector('.nav');
  if (nav && !document.querySelector('#staff-logout')) {
    const logout = document.createElement('button');
    logout.id = 'staff-logout';
    logout.className = 'nav-logout';
    logout.type = 'button';
    logout.textContent = 'Sign out';
    logout.onclick = async () => { try { await fetch('http://localhost:5016/api/auth/logout', { method: 'POST', credentials: 'include' }); } finally { location.replace('/'); } };
    nav.append(logout);
  }
  if (nav) nav.classList.add('nav-ready');
  return account.role;
}

async function api(path, method = 'GET', body) {
  let r;
  try { r = await fetch(`http://localhost:5016${API}/${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new Error('Cannot reach the clinic server. Check that it is running and try again.'); }
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!r.ok) {
    const error = new Error(data?.message || Object.values(data?.errors || {}).flat().join(' ') || data?.title || `Request failed (${r.status}).`);
    error.status = r.status;
    error.fieldErrors = data?.errors || {};
    if (r.status === 401) { error.message = 'Your session expired. Sign in again.'; location.replace('/login.html?role=Staff'); }
    if (r.status === 403) error.message = 'Your account does not have permission to do that.';
    throw error;
  }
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
const button = (label, fn, editorId = '') => `<button type="button" class="btn-2" data-action="${actions.push(fn) - 1}" data-editor-target="${esc(editorId)}">${label}</button>`;
const row = (title, sub, end = '') => `<div class="row"><div class="box-11"><strong>${esc(title)}</strong><div class="box-12">${esc(sub)}</div></div>${end}</div>`;
const card = (title, html) => `<section class="card"><h2 class="heading-2">${title}</h2>${html || '<p>Nothing here yet.</p>'}</section>`;
const layout = (left, right) => { main.innerHTML = `<div class="box-6"><div class="box-7">${left}</div><div class="box-13">${right}</div></div>`; };
const showError = e => {
  main.querySelectorAll('[data-message]').forEach(el => el.remove());
  main.insertAdjacentHTML('afterbegin', `<p data-message role="alert" class="text">${esc(e.message || 'Something went wrong. Please try again.')}</p>`);
};
const showNotice = message => {
  main.querySelectorAll('[data-message]').forEach(el => el.remove());
  main.insertAdjacentHTML('afterbegin', `<p data-message role="status" class="text">${esc(message)}</p>`);
};
function confirmInApp(title, message, actionLabel = 'Continue') {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog';
    dialog.innerHTML = `<h2>${esc(title)}</h2><p>${esc(message)}</p><div class="app-dialog-actions"><button type="button" class="btn-2" data-cancel>Cancel</button><button type="button" class="btn" data-confirm>${esc(actionLabel)}</button></div>`;
    const finish = value => { dialog.close(); dialog.remove(); resolve(value); };
    dialog.querySelector('[data-cancel]').onclick = () => finish(false);
    dialog.querySelector('[data-confirm]').onclick = () => finish(true);
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('[data-confirm]').focus();
  });
}
function promptInApp(title, message, { value = '', maxLength = 500, multiline = false, actionLabel = 'Save' } = {}) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog';
    const field = multiline
      ? `<textarea class="input app-dialog-textarea" maxlength="${maxLength}">${esc(value)}</textarea>`
      : `<input class="input" value="${esc(value)}" maxlength="${maxLength}">`;
    dialog.innerHTML = `<h2>${esc(title)}</h2><p>${esc(message)}</p><label class="field">${field}</label><div class="app-dialog-actions"><button type="button" class="btn-2" data-cancel>Cancel</button><button type="button" class="btn" data-confirm>${esc(actionLabel)}</button></div>`;
    const input = dialog.querySelector('input, textarea');
    const finish = result => { dialog.close(); dialog.remove(); resolve(result); };
    dialog.querySelector('[data-cancel]').onclick = () => finish(null);
    dialog.querySelector('[data-confirm]').onclick = () => finish(input.value);
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
    input.select();
  });
}
function showPatientCredentials(patientName, credentials) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog';
    dialog.innerHTML = `<p class="app-dialog-kicker">PATIENT PORTAL ACCESS</p><h2>Account ready</h2><p>Give these sign-in details to ${esc(patientName)} in person. Save the temporary password before closing; it will not be shown again.</p><label class="field">Patient ID<input class="input" value="${esc(credentials.loginId)}" readonly></label><label class="field">Temporary password<input class="input" value="${esc(credentials.temporaryPassword)}" readonly></label><p class="app-dialog-status" role="status"></p><div class="app-dialog-actions"><button type="button" class="btn-2" data-copy>Copy credentials</button><button type="button" class="btn" data-close>Done</button></div>`;
    const finish = () => { dialog.close(); dialog.remove(); resolve(); };
    dialog.querySelector('[data-close]').onclick = finish;
    dialog.querySelector('[data-copy]').onclick = async event => {
      const button = event.currentTarget;
      const status = dialog.querySelector('.app-dialog-status');
      const text = `Patient ID: ${credentials.loginId}\nTemporary password: ${credentials.temporaryPassword}`;
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = 'Credentials copied.';
      } catch {
        status.textContent = 'Copy is unavailable here. Select and copy the details above.';
      }
    };
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('[data-close]').focus();
  });
}
main.addEventListener('click', async e => {
  const b = e.target.closest('[data-action]');
  if (b) try {
    b.closest('.row')?.querySelectorAll('.action-error').forEach(error => error.remove());
    const navigation = /^(Edit|Cancel editing|Stop rescheduling|Reschedule)$/.test(b.textContent.trim());
    await actions[b.dataset.action]();
    if (navigation) {
      const editor = b.dataset.editorTarget ? main.querySelector(`#${CSS.escape(b.dataset.editorTarget)}`) : main.querySelector('#book, #patient, #person, #service, #medicine');
      if (editor) {
        requestAnimationFrame(() => {
          editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
          editor.querySelector('input, select, textarea')?.focus({ preventScroll: true });
        });
      }
    } else showNotice('Change saved successfully.');
  } catch (err) {
    const rowElement = b.closest('.row');
    if (rowElement) {
      const message = document.createElement('p');
      message.className = 'action-error';
      message.setAttribute('role', 'alert');
      message.textContent = err.message || 'This action could not be completed.';
      rowElement.append(message);
    } else showError(err);
  }
});

// Field: [name, label, type, options]. Types ending in "?" are optional.
function control([name, label, type = 'text', options], values) {
  const kind = type.replace('?', ''), required = type.endsWith('?') ? '' : 'required', v = values[name] ?? '';
  const limits = { firstName: 80, lastName: 80, role: 80, name: label === 'Service name' ? 100 : 120, description: 300, strength: 60,
    unit: 40, contactNumber: 30, email: 120, address: 250, instructions: 500, notes: 3000, password: 200 };
  const maxLength = limits[name] ? `maxlength="${limits[name]}"` : '';
  const input = kind === 'select'
    ? `<select class="input" name="${name}" ${required}><option value="">Choose...</option>${options.map(([id, text]) => `<option value="${esc(id)}" ${String(id) === String(v) ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select>`
    : `<input class="input" name="${name}" type="${kind}" value="${esc(v)}" ${required} ${maxLength} ${kind === 'number' ? `min="${name === 'quantity' ? 1 : name === 'durationMinutes' ? 5 : 0}" max="${name === 'durationMinutes' ? 240 : 2147483647}" step="1"` : ''} ${kind === 'tel' ? 'pattern="[0-9+(). -]{7,30}" title="Use 7 to 30 digits, spaces, or + ( ) - characters."' : ''} ${kind === 'date' && name === 'dateOfBirth' ? `max="${day()}"` : ''} ${kind === 'password' ? 'minlength="12" autocomplete="new-password"' : ''}>`;
  return `<label class="field">${label}${input}<span class="field-error" data-for="${name}" hidden></span></label>`;
}
function formCard(id, title, fields, submit, values = {}) {
  return `<section class="card" id="${id}"><h2 class="heading-2">${title}</h2><form novalidate style="display:flex;flex-direction:column;gap:14px">${fields.map(f => control(f, values)).join('')}<p role="alert" class="text form-error" hidden></p><button class="btn" type="submit">${submit}</button></form></section>`;
}
function onSubmit(id, save) {
  const form = document.querySelector(`#${id} form`);
  form.addEventListener('input', e => {
    e.target.setCustomValidity('');
    if (e.target.name) {
      const fieldError = form.querySelector(`[data-for="${CSS.escape(e.target.name)}"]`);
      if (fieldError) { fieldError.textContent = ''; fieldError.hidden = true; }
      e.target.removeAttribute('aria-invalid');
    }
    form.querySelector('.form-error').hidden = true;
  });
  form.onsubmit = async e => {
    e.preventDefault();
    const feedback = form.querySelector('.form-error');
    feedback.hidden = true;
    form.querySelectorAll('.field-error').forEach(x => { x.hidden = true; x.textContent = ''; });
    for (const phone of form.querySelectorAll('input[type=tel]')) {
      phone.setCustomValidity(phone.value && !/^[0-9+(). -]{7,30}$/.test(phone.value) ? 'Enter a phone number using 7 to 30 digits, spaces, or + ( ) - characters.' : '');
    }
    for (const input of form.querySelectorAll('input[required]:not([type=checkbox]), textarea[required]')) {
      if (!input.value.trim()) input.setCustomValidity('This field is required.');
    }
    if (!form.reportValidity()) return;
    const scheduledAt = form.elements.scheduledAt?.value;
    if (scheduledAt && new Date(scheduledAt) <= new Date()) {
      feedback.textContent = 'Choose a future date and time for the appointment.';
      feedback.hidden = false;
      form.elements.scheduledAt.focus();
      return;
    }
    const data = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v === '' ? null : v]));
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'string' && key !== 'password') data[key] = value.trim() || null;
    }
    for (const i of form.querySelectorAll('[type=number], select[name$=Id]')) data[i.name] = Number(data[i.name]);
    if ('isActive' in data) data.isActive = data.isActive === 'true';
    const submit = form.querySelector('button[type=submit]');
    if (submit) submit.disabled = true;
    try { await save(data); await render(); showNotice('Saved successfully.'); }
    catch (err) {
      let hasFieldError = false;
      for (const [key, messages] of Object.entries(err.fieldErrors || {})) {
        const fieldName = key.split('.').pop().toLowerCase();
        const fieldError = [...form.querySelectorAll('.field-error')].find(x => x.dataset.for.toLowerCase() === fieldName);
        if (fieldError) {
          fieldError.textContent = Array.isArray(messages) ? messages.join(' ') : String(messages);
          fieldError.hidden = false;
          const input = form.elements[fieldError.dataset.for];
          if (input) input.setAttribute('aria-invalid', 'true');
          hasFieldError = true;
        }
      }
      if (!hasFieldError || err.status === 409) { feedback.textContent = err.message; feedback.hidden = false; }
      const firstInvalid = form.querySelector('.field-error:not([hidden])');
      firstInvalid?.previousElementSibling?.focus();
    }
    finally { if (submit?.isConnected) submit.disabled = false; }
  };
}

async function checkDuplicate(path, item, excludeId) {
  const query = path === 'patients' ? '' : '?includeInactive=true';
  const existing = await api(`${path}${query}`);
  const norm = value => String(value ?? '').trim().toLocaleLowerCase();
  const duplicate = existing.find(record => {
    if (record.id === excludeId) return false;
    if (path === 'patients') {
      const sameName = norm(record.firstName) === norm(item.firstName) && norm(record.lastName) === norm(item.lastName);
      const sameEmail = item.email && norm(item.email) === norm(record.email);
      const samePhone = item.contactNumber && norm(item.contactNumber) === norm(record.contactNumber);
      const sameBirthDate = item.dateOfBirth && item.dateOfBirth === record.dateOfBirth;
      const identifiersBlank = !item.email && !item.contactNumber && !item.dateOfBirth && !record.email && !record.contactNumber && !record.dateOfBirth;
      return Boolean(sameEmail || (sameName && (samePhone || sameBirthDate || identifiersBlank)));
    }
    if (path === 'staff') {
      const sameName = norm(record.firstName) === norm(item.firstName) && norm(record.lastName) === norm(item.lastName);
      return sameName && (item.contactNumber ? norm(item.contactNumber) === norm(record.contactNumber) : !record.contactNumber);
    }
    if (path === 'servicetypes') return norm(record.name) === norm(item.name);
    if (path === 'medicines') return norm(record.name) === norm(item.name) && norm(record.strength) === norm(item.strength);
    return false;
  });
  if (!duplicate) return;
  const label = path === 'patients' || path === 'staff' ? `${duplicate.firstName} ${duplicate.lastName}` : duplicate.name;
  const kind = { patients: 'patient', staff: 'staff member', servicetypes: 'service', medicines: 'medicine' }[path];
  throw new Error(`A matching ${kind} already exists${label ? ` (${label})` : ''}. Search for or edit the existing record.`);
}

const activeField = ['isActive', 'Active', 'select', [['true', 'Yes'], ['false', 'No']]];

// A list beside an add form; "Edit" turns the form into an edit form.
function editor(id, path, noun, fields, item) {
  const values = item || { isActive: true };
  return [formCard(id, `${item ? 'Edit' : 'Add'} ${noun}`, fields, 'Save', values) + (item ? button('Cancel editing', render, id) : ''),
    () => onSubmit(id, async d => {
      const payload = { ...values, ...d };
      await checkDuplicate(path, payload, item?.id);
      return api(item ? `${path}/${item.id}` : path, item ? 'PUT' : 'POST', payload);
    })];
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
      <div class="box-6"><div class="box-7"><div class="box-8"><div class="ring" style="background:conic-gradient(#35d07f 0 ${today.length ? done / today.length * 100 : 0}%,#a86b6e 0)"><div class="box-9">${done}/${today.length}</div></div><div class="box-10"><h2 class="heading">Today's consultations</h2><div>${done} completed, ${today.length - done} still open</div></div></div>
      ${card('Up next', next.map(c => row(c.patientName, `${when(c.scheduledAt)}, ${c.serviceType}`, statusBadge(c))).join(''))}</div>
      <div class="box-13">${card('Stock alerts', alerts.map(m => row(medName(m), `${m.stockQuantity} left, expires ${m.expirationDate}`, stock(m))).join(''))}</div></div>`;
  },

  async patients(item, search = '') {
    const term = search.trim();
    const list = term ? await api(`patients?search=${encodeURIComponent(term)}`) : [];
    const [form, bind] = editor('patient', 'patients', 'patient', [['firstName', 'First name'], ['lastName', 'Last name'], ['sex', 'Sex', 'select?', [['Female', 'Female'], ['Male', 'Male'], ['Other', 'Other']]], ['dateOfBirth', 'Birth date', 'date?'], ['contactNumber', 'Contact number', 'tel?'], ['address', 'Address', 'text?']], item);
    const rows = list.map(p => row(full(p), `Patient ID: ${p.patientNumber || `PAT-${p.id}`}`,
      button('Edit', () => render(p, search), 'patient') + button('Create / reset portal login', async () => {
        if (!await confirmInApp('Create or reset portal access?', `This will generate a new temporary password for ${full(p)} and replace any existing password.`, 'Create / reset')) return;
        const credentials = await api('auth/patient-accounts', 'POST', { patientId: p.id });
        await showPatientCredentials(full(p), credentials);
      }) + button('Delete', async () => {
        if (await confirmInApp('Delete patient and history?', `Permanently delete ${full(p)}, their portal account, appointments, consultation notes, medicine dispense history, and change requests? Medicine stock will remain unchanged.`, 'Delete patient')) { await api(`patients/${p.id}`, 'DELETE'); await render(undefined, search); }
      }))).join('');
    const accountForm = '';
    const results = rows || (term ? '<p>No patients found. Check the name or ID and try again.</p>' : '<p>Start typing a patient name or ID to search.</p>');
    layout(card('Patients', `<form id="find" autocomplete="off"><div class="patient-search"><input class="input" name="q" aria-label="Search name or patient ID" aria-autocomplete="list" aria-controls="patient-suggestions" aria-expanded="false" placeholder="Start typing a patient name or ID" value="${esc(search)}" style="width:100%;box-sizing:border-box"><div id="patient-suggestions" class="patient-suggestions" role="listbox" hidden></div></div></form>${results}`), form + accountForm);
    const find = document.getElementById('find');
    const query = find.elements.q;
    const suggestions = document.getElementById('patient-suggestions');
    let suggestionTimer;
    let suggestionRequest = 0;
    query.addEventListener('input', () => {
      clearTimeout(suggestionTimer);
      const value = query.value.trim();
      const requestId = ++suggestionRequest;
      suggestions.replaceChildren();
      suggestions.hidden = true;
      query.setAttribute('aria-expanded', 'false');
      if (!value) return;
      suggestionTimer = setTimeout(async () => {
        try {
          const matches = await api(`patients?search=${encodeURIComponent(value)}`);
          if (requestId !== suggestionRequest) return;
          const options = matches.slice(0, 8).map(patient => {
            const option = document.createElement('button');
            option.type = 'button';
            option.className = 'patient-suggestion';
            option.setAttribute('role', 'option');
            const patientId = patient.patientNumber || `PAT-${patient.id}`;
            option.textContent = `${full(patient)}  -  ${patientId}`;
            option.onclick = () => render(undefined, patientId).catch(showError);
            return option;
          });
          if (!options.length) {
            const empty = document.createElement('div');
            empty.className = 'patient-suggestion-empty';
            empty.textContent = 'No matching patients';
            options.push(empty);
          }
          suggestions.replaceChildren(...options);
          suggestions.hidden = false;
          query.setAttribute('aria-expanded', 'true');
        } catch (error) { showError(error); }
      }, 250);
    });
    query.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        suggestions.hidden = true;
        query.setAttribute('aria-expanded', 'false');
      }
    });
    find.onsubmit = e => { e.preventDefault(); render(undefined, query.value).catch(showError); };
    bind();
  },

  async appointments(item) {
    const [list, patients, staff, services, changeRequests] = await Promise.all(['consultations', 'patients', 'staff', 'servicetypes'].map(p => api(p)).concat([api('appointment-change-requests')]));
    const hasPendingRequest = consultationId => changeRequests.some(request => request.consultationId === consultationId && request.status === 'Pending');
    const pendingActionError = 'Review or decline this patient\'s pending appointment change request before changing or cancelling the appointment.';
    const rows = list.map(c => row(`${when(c.scheduledAt)}  -  ${c.patientName}`, [c.serviceType, c.staffName, c.notes].filter(Boolean).join(', '),
      status(c) === 'Completed'
        ? statusBadge(c) + button('Delete history', async () => {
          if (!await confirmInApp('Delete appointment history?', `Permanently remove this completed appointment, its notes, and its dispense history for ${c.patientName}? Medicine stock will remain unchanged.`, 'Delete history')) return;
          await api(`consultations/${c.id}/history`, 'DELETE');
          await render();
        })
        : status(c) !== 'Scheduled' ? statusBadge(c) :
        button('Complete', async () => {
          if (hasPendingRequest(c.id))
            throw new Error('Review or decline this patient\'s pending appointment change request before completing the appointment.');
          const notes = await promptInApp('Complete consultation', 'Add the consultation notes (3,000 characters maximum).', { value: c.notes || '', maxLength: 3000, multiline: true, actionLabel: 'Complete visit' });
          if (notes === null) return;
          if (notes.length > 3000) throw new Error('Consultation notes must be 3,000 characters or fewer.');
          await api(`consultations/${c.id}/complete`, 'POST', { notes }); await render();
        }) +
        button('Reschedule', () => { if (hasPendingRequest(c.id)) throw new Error(pendingActionError); return render(c); }, 'book') +
        button('Cancel', async () => { if (hasPendingRequest(c.id)) throw new Error(pendingActionError); if (await confirmInApp('Cancel appointment?', `Cancel the appointment for ${c.patientName}?`, 'Cancel appointment')) { await api(`consultations/${c.id}/cancel`, 'POST'); await render(); } }))).join('');
    const time = ['scheduledAt', 'Date and time', 'datetime-local'];
    const form = item
      ? formCard('book', `Reschedule ${esc(item.patientName)}`, [time], 'Save new time', { scheduledAt: localInput(item.scheduledAt) }) + button('Stop rescheduling', render, 'book')
      : formCard('book', 'Book appointment', [['patientId', 'Patient', 'select', patients.map(p => [p.id, full(p)])], ['serviceTypeId', 'Service', 'select', services.map(s => [s.id, `${s.name} (${s.durationMinutes} min)`])], ['staffMemberId', 'Staff', 'select', staff.map(s => [s.id, full(s)])], time], 'Book appointment');
    const pendingRequests = changeRequests.filter(request => request.status === 'Pending').map(request => row(
      `${request.patientName}  -  appointment change requested`,
      `Current: ${request.currentServiceType}, ${when(request.currentScheduledAt)}. Requested: ${request.requestedServiceType}, ${when(request.requestedAt)}.${request.reason ? ` Reason: ${request.reason}` : ''}`,
      button('Approve', async () => {
        if (await confirmInApp('Approve appointment change?', `Apply the requested appointment update for ${request.patientName}?`, 'Approve change')) { await api(`appointment-change-requests/${request.id}/approve`, 'POST', { response: null }); await render(); }
      }) + button('Decline', async () => {
        const response = await promptInApp('Decline appointment change', 'Add an optional message for the patient (500 characters maximum).', { maxLength: 500, multiline: true, actionLabel: 'Decline request' });
        if (response !== null) {
          if (response.length > 500) throw new Error('The response must be 500 characters or fewer.');
          await api(`appointment-change-requests/${request.id}/decline`, 'POST', { response: response.trim() || null }); await render();
        }
      })
    )).join('');
    layout(card('Appointments', rows) + card('Patient change requests', pendingRequests), form);
    onSubmit('book', d => {
      d.scheduledAt = new Date(d.scheduledAt).toISOString();
      return item ? api(`consultations/${item.id}`, 'PUT', { ...d, notes: item.notes }) : api('consultations', 'POST', d);
    });
  },

  async medicines(item) {
    const list = await api('medicines?includeInactive=true');
    const [form, bind] = editor('medicine', 'medicines', 'medicine', [['name', 'Name'], ['strength', 'Strength', 'text?'], ['unit', 'Unit', 'text?'], ['stockQuantity', 'Quantity', 'number'], ['lowStockThreshold', 'Low-stock level', 'number'], ['expirationDate', 'Expiry date', 'date'], activeField], item);
    layout(card('Inventory', list.map(m => row(medName(m), `${m.stockQuantity} ${m.unit || ''}, expires ${m.expirationDate}${m.isActive ? '' : ', inactive'}`,
      stock(m) + button('Edit', () => render(m), 'medicine') + button('Restock', async () => {
        const raw = await promptInApp('Restock medicine', `How many ${medName(m)} units should be added?`, { maxLength: 10, actionLabel: 'Restock' });
        if (raw === null) return;
        if (!/^\d+$/.test(raw.trim()) || Number(raw) < 1 || Number(raw) > 2147483647) throw new Error('Enter a whole number between 1 and 2,147,483,647.');
        await api(`medicines/${m.id}/restock`, 'POST', { quantityToAdd: Number(raw) }); await render();
      }))).join('')), form);
    bind();
  },

  async dispensing() {
    const [history, consultations, meds] = await Promise.all(['medicinedispenses', 'consultations?status=Completed', 'medicines'].map(p => api(p)));
    layout(card('Dispensing history', history.map(h => row(`${h.medicine}, ${h.quantity}`, `${h.patientName}, ${when(h.dispensedAtUtc.replace(/Z?$/, 'Z'))}`, badge('Dispensed', 4))).join('')),
      formCard('give', 'New dispensing', [['consultationId', 'Completed consultation', 'select', consultations.map(c => [c.id, `${c.patientName}, ${when(c.scheduledAt)}`])], ['medicineId', 'Medicine', 'select', meds.map(m => [m.id, `${medName(m)} (${m.stockQuantity} left)`])], ['quantity', 'Quantity', 'number'], ['instructions', 'Instructions', 'text?']], 'Dispense medicine'));
    onSubmit('give', d => {
      if (history.some(h => h.consultationId === d.consultationId && h.medicineId === d.medicineId))
        throw new Error('This medicine has already been recorded for that consultation. Choose another medicine or consultation.');
      return api('medicinedispenses', 'POST', d);
    });
  },

  async staff(edit) {
    const [staff, services] = await Promise.all([api('staff?includeInactive=true'), api('servicetypes?includeInactive=true')]);
    const accountForm = currentRole === 'Admin' ? formCard('staff-account', 'Staff sign-in access', [['staffMemberId', 'Staff member', 'select', staff.map(s => [s.id, `${full(s)} (STAFF-${String(s.id).padStart(4, '0')})`])], ['password', 'Set or reset password (12+ characters)', 'password']], 'Save staff access') : '';
    const staffRows = staff.map(s => row(full(s), `${s.role}${s.isActive ? '' : ', inactive'}  -  STAFF-${String(s.id).padStart(4, '0')}`, currentRole === 'Admin'
      ? button('Edit', () => render(s), 'person') + button('Delete', async () => {
        if (await confirmInApp('Delete staff member?', `Permanently delete ${full(s)} and their sign-in access? Staff with appointment history cannot be deleted; set them inactive instead.`, 'Delete staff')) {
          await api(`staff/${s.id}`, 'DELETE');
          await render();
        }
      })
      : '')).join('');
    const serviceRows = services.map(s => row(s.name, `${s.durationMinutes} minutes${s.isActive ? '' : ', inactive'}`, currentRole === 'Admin' ? button('Edit', () => render(s), 'service') : '')).join('');
    if (currentRole === 'Admin') {
      const [sForm, bindStaff] = editor('person', 'staff', 'staff member', [['firstName', 'First name'], ['lastName', 'Last name'], ['role', 'Role'], ['contactNumber', 'Contact number', 'tel?'], activeField], edit?.role ? edit : null);
      const [vForm, bindService] = editor('service', 'servicetypes', 'service', [['name', 'Service name'], ['description', 'Description', 'text?'], ['durationMinutes', 'Duration in minutes', 'number'], activeField], edit?.durationMinutes ? edit : null);
      layout(card('Health staff', staffRows) + card('Services', serviceRows), sForm + vForm + accountForm);
      bindStaff(); bindService();
      onSubmit('staff-account', d => api('auth/staff-accounts', 'POST', d));
    } else {
      layout(card('Health staff', staffRows) + card('Services', serviceRows), '<section class="card"><h2 class="heading-2">Account access</h2><p>Ask an admin to create or reset a staff sign-in for you.</p></section>');
    }
  }
};

const page = location.pathname.split('/').pop().replace('.html', '') || 'index';
let currentRole = 'Staff';
async function render(...args) { actions = []; currentRole = await requireAdmin(); await pages[page](...args); }
main.innerHTML = '<p class="page-loading" role="status">Loading clinic data…</p>';
render().catch(e => {
  document.querySelector('.nav')?.classList.add('nav-ready');
  main.innerHTML = '';
  showError(e);
});
