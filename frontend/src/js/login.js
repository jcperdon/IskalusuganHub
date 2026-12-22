const role = new URLSearchParams(location.search).get('role') === 'Patient' ? 'Patient' : 'Staff';
document.querySelector('#login-role').textContent = role === 'Patient' ? 'PATIENT PORTAL SIGN IN' : 'CLINIC STAFF SIGN IN';
if (role === 'Patient') {
  document.querySelector('#login-label').childNodes[0].textContent = 'Patient ID';
  document.querySelector('#login-hint').textContent = 'Sign in with the Patient ID and temporary password provided by your clinic.';
  document.querySelector('#login-form [name="login"]').type = 'text';
  document.querySelector('#login-form [name="password"]').minLength = 1;
} else {
  document.querySelector('#login-form [name="login"]').removeAttribute('placeholder');
  document.querySelector('#login-form [name="password"]').removeAttribute('placeholder');
}
const form = document.querySelector('#login-form');
const error = document.querySelector('.login-error');
form.addEventListener('input', () => { error.hidden = true; error.textContent = ''; });
form.onsubmit = async event => {
  event.preventDefault();
  error.hidden = true;
  const data = Object.fromEntries(new FormData(form));
  const submit = form.querySelector('button[type="submit"]');
  try {
    if (submit) submit.disabled = true;
    const response = await fetch('http://localhost:5016/api/auth/login', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    let result = {};
    try { result = await response.json(); } catch {}
    if (!response.ok) throw new Error(result.message || 'Sign-in failed.');
    if (role === 'Patient' ? result.role !== 'Patient' : !['Admin', 'Staff'].includes(result.role)) throw new Error('That account belongs to the other portal. Choose the matching sign-in page.');
    location.replace(result.role === 'Patient' ? '/portal.html' : '/public/index.html');
  } catch (e) {
    error.textContent = e.message === 'Failed to fetch' ? 'The clinic server is unavailable. Check that it is running and try again.' : e.message;
    error.hidden = false;
    error.focus();
  } finally {
    if (submit?.isConnected) submit.disabled = false;
  }
};
