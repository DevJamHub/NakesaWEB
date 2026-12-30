// Small DOM helpers shared by all auth pages.
import { PAGES } from './config.js';
import { authStatus, getSession, signInWithGoogle } from './auth.js';
import { friendlyError } from './errors.js';

/* ---------- Loading state ---------- */

/** Disable a button and show a spinner + text (e.g. "Signing in…"). */
export function setLoading(button, loading, loadingText) {
  const label = button.querySelector('.btn-label');
  if (loading) {
    button.dataset.label = label.textContent;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.classList.add('is-loading');
    if (loadingText) label.textContent = loadingText;
  } else {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    button.classList.remove('is-loading');
    if (button.dataset.label) label.textContent = button.dataset.label;
  }
}

/* ---------- Alerts ---------- */

export function showAlert(container, message, tone = 'error') {
  container.innerHTML = '';
  const div = document.createElement('div');
  div.className = `alert alert-${tone}`;
  div.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  div.textContent = message;
  container.append(div);
  container.hidden = false;
}

export function clearAlert(container) {
  container.innerHTML = '';
  container.hidden = true;
}

/* ---------- Form fields ---------- */

/** Show or clear the error text under an input (expects <p id="{input.id}-error">). */
export function setFieldError(input, message) {
  const errorEl = document.getElementById(`${input.id}-error`);
  const field = input.closest('.field');
  if (message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    field.classList.add('field-invalid');
  } else {
    errorEl.textContent = '';
    errorEl.hidden = true;
    input.removeAttribute('aria-invalid');
    field.classList.remove('field-invalid');
  }
  return !message;
}

/** Run validators; focus the first invalid field. Returns true when all pass. */
export function validateFields(checks) {
  let firstInvalid = null;
  for (const [input, message] of checks) {
    if (!setFieldError(input, message) && !firstInvalid) firstInvalid = input;
  }
  firstInvalid?.focus();
  return !firstInvalid;
}

/** Wire up every "Show / Hide" password button on the page. */
export function initPasswordToggles() {
  document.querySelectorAll('.field-toggle').forEach((btn) => {
    const input = document.getElementById(btn.getAttribute('aria-controls'));
    btn.addEventListener('click', () => {
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.textContent = reveal ? 'Sembunyi' : 'Lihat';
      btn.setAttribute('aria-pressed', String(reveal));
      btn.setAttribute('aria-label', reveal ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    });
  });
}

/* ---------- Cara masuk yang tersedia ---------- */

/**
 * Tombol Google dan link "Lupa kata sandi" tersembunyi dulu (atribut hidden + data-requires di HTML), lalu
 * dimunculkan kalau server mendukungnya. Mode demo tanpa Supabase hanya punya email + kata sandi.
 */
export async function showSignInOptions() {
  const { options } = await authStatus().catch(() => ({ options: {} }));
  const available = { google: options?.google, reset: options?.password_reset };
  document.querySelectorAll('[data-requires]').forEach((el) => (el.hidden = !available[el.dataset.requires]));
}

/** Tombol "Lanjut dengan Google". `lockWhileBusy`: tombol lain yang ikut dikunci selama berpindah halaman. */
export function initGoogleButton(lockWhileBusy = []) {
  const button = document.querySelector('[data-google]');
  button?.addEventListener('click', () => {
    lockWhileBusy.forEach((b) => (b.disabled = true));
    setLoading(button, true, 'Membuka Google…');
    signInWithGoogle();
  });
  // Kembali dengan tombol "Back" browser: halaman lama muncul lagi dalam keadaan tombol terkunci.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || !button?.disabled) return;
    setLoading(button, false);
    lockWhileBusy.forEach((b) => (b.disabled = false));
  });
}

/* ---------- Page guards ---------- */

/** For login / sign-up pages: signed-in users go straight to the app. */
export async function redirectIfSignedIn(alertBox) {
  try {
    if (await getSession()) window.location.replace(PAGES.dashboard);
  } catch (error) {
    if (alertBox) showAlert(alertBox, friendlyError(error, 'session'));
  }
}

/** For private pages: signed-out users go to the login page. Returns the session. */
export async function requireSession() {
  const session = await getSession();
  if (!session) {
    window.location.replace(PAGES.login);
    return null;
  }
  return session;
}
