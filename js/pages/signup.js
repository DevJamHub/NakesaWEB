import { PAGES } from '../config.js';
import { resendConfirmation, signUpWithEmail } from '../auth.js';
import { friendlyError } from '../errors.js';
import {
  clearAlert, initGoogleButton, initPasswordToggles, redirectIfSignedIn, setLoading, showAlert, showSignInOptions,
  validateFields,
} from '../ui.js';
import { validateConfirm, validateEmail, validateFullName, validatePassword } from '../validation.js';

const form = document.getElementById('signup-form');
const fullName = document.getElementById('full-name');
const email = document.getElementById('email');
const password = document.getElementById('password');
const confirm = document.getElementById('confirm');
const submit = document.getElementById('submit');
const alertBox = document.getElementById('alert');

redirectIfSignedIn(alertBox);
showSignInOptions();
initGoogleButton([submit]);
initPasswordToggles();

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;

  const valid = validateFields([
    [fullName, validateFullName(fullName.value)],
    [email, validateEmail(email.value)],
    [password, validatePassword(password.value)],
    [confirm, validateConfirm(password.value, confirm.value)],
  ]);
  if (!valid) return;

  clearAlert(alertBox);
  setLoading(submit, true, 'Membuat akun…');
  try {
    if (await signUpWithEmail(fullName.value, email.value, password.value) === 'signed_in') {
      window.location.replace(PAGES.dashboard);
      return;
    }
    // Email harus dikonfirmasi dulu lewat link yang dikirim Supabase.
    document.getElementById('confirm-email').textContent = email.value.trim();
    document.getElementById('signup-card').hidden = true;
    document.getElementById('confirm-card').hidden = false;
    waitBeforeResend();
  } catch (error) {
    showAlert(alertBox, friendlyError(error, 'signUp'));
    setLoading(submit, false);
  }
});

/* ---------- Kirim ulang email konfirmasi ---------- */
const resend = document.getElementById('resend');
const confirmAlert = document.getElementById('confirm-alert');

/** Supabase membatasi satu email per menit, jadi tombolnya menghitung mundur dulu. */
function waitBeforeResend(seconds = 60) {
  const label = resend.querySelector('.btn-label');
  resend.disabled = true;
  label.textContent = `Kirim ulang email (${seconds} detik)`;
  if (seconds > 0) {
    setTimeout(waitBeforeResend, 1000, seconds - 1);
  } else {
    label.textContent = 'Kirim ulang email';
    resend.disabled = false;
  }
}

resend.addEventListener('click', async () => {
  clearAlert(confirmAlert);
  setLoading(resend, true, 'Mengirim…');
  try {
    await resendConfirmation(email.value);
    showAlert(confirmAlert, 'Email konfirmasi sudah dikirim ulang.', 'success');
  } catch (error) {
    showAlert(confirmAlert, friendlyError(error, 'resend'));
  }
  setLoading(resend, false);
  waitBeforeResend();
});
