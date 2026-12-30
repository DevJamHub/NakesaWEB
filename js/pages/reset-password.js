// Dibuka dari link "lupa kata sandi" di email (?code=… sekali pakai). Kodenya ditukar dulu dengan sesi login,
// lalu pengguna membuat kata sandi baru.
import { PAGES } from '../config.js';
import { exchangeCode, getSession, updatePassword } from '../auth.js';
import { friendlyError } from '../errors.js';
import { clearAlert, initPasswordToggles, setLoading, showAlert, validateFields } from '../ui.js';
import { validateConfirm, validatePassword } from '../validation.js';

const code = new URLSearchParams(window.location.search).get('code');
window.history.replaceState(null, '', window.location.pathname);

let session = null;
try {
  if (code) await exchangeCode(code);
  session = await getSession({ fresh: true });
} catch (error) {
  if (error.status >= 500 || error instanceof TypeError) {
    document.getElementById('expired-text').textContent = friendlyError(error, 'reset');
  }
}

document.getElementById('loader').hidden = true;
document.getElementById('content').hidden = false;
document.getElementById(session ? 'reset-card' : 'expired-card').hidden = false;

if (session) {
  initPasswordToggles();
  const form = document.getElementById('reset-form');
  const password = document.getElementById('password');
  const confirm = document.getElementById('confirm');
  const submit = document.getElementById('submit');
  const alertBox = document.getElementById('alert');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;

    const valid = validateFields([
      [password, validatePassword(password.value)],
      [confirm, validateConfirm(password.value, confirm.value)],
    ]);
    if (!valid) return;

    clearAlert(alertBox);
    setLoading(submit, true, 'Menyimpan…');
    try {
      await updatePassword(password.value);
      window.location.replace(PAGES.dashboard);
    } catch (error) {
      showAlert(alertBox, friendlyError(error, 'update'));
      setLoading(submit, false);
    }
  });
}
