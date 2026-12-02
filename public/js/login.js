// The login page. On success the server sets a cookie and the app opens.

const form = document.querySelector('#login-form');
const email = document.querySelector('#email');
const password = document.querySelector('#password');
const error = document.querySelector('#login-error');
const submit = document.querySelector('#login-submit');
const toggle = document.querySelector('#toggle-password');

toggle.addEventListener('click', () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
  password.focus();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  error.textContent = '';
  if (!email.value.trim() || !password.value) {
    error.textContent = 'Enter your email and password.';
    return;
  }
  submit.disabled = true;
  submit.textContent = 'Logging in…';
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Boardnotes': '1' },
      body: JSON.stringify({ email: email.value, password: password.value }),
    });
    if (response.ok) {
      window.location.replace('/');
      return;
    }
    const result = await response.json().catch(() => ({}));
    error.textContent = result.error ?? `Couldn't log in (${response.status}).`;
    password.select();
  } catch {
    error.textContent = "Can't reach Boardnotes. Check your internet connection and try again.";
  }
  submit.disabled = false;
  submit.textContent = 'Log in';
});
