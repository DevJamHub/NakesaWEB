// Authentication service — the only file that talks to api/auth.php.
// Page scripts use these functions instead of calling the API directly.
// Server menyimpan login di cookie HttpOnly: session PHP di mode demo, token Supabase kalau terhubung ke Supabase.
import { api } from './api.js';

let status; // jawaban GET api/auth.php: { user, options }, diminta satu kali per halaman

/** { user: { id, email } | null, options: { google, password_reset } } */
export function authStatus({ fresh = false } = {}) {
  if (fresh || !status) {
    status = api('auth.php');
    status.catch(() => { status = null; }); // gagal (misalnya offline): boleh dicoba lagi
  }
  return status;
}

/** { user: { id, email } } when signed in, otherwise null. */
export async function getSession(options) {
  const { user } = await authStatus(options);
  return user ? { user } : null;
}

/**
 * Calls back with 'SIGNED_OUT' when the session ended in another tab (checked whenever this tab
 * becomes visible again). Returns a function that stops listening.
 */
export function onAuthChange(callback) {
  const check = async () => {
    if (document.visibilityState !== 'visible') return;
    try {
      if (!(await getSession({ fresh: true }))) callback('SIGNED_OUT');
    } catch { /* offline: check again next time */ }
  };
  document.addEventListener('visibilitychange', check);
  return () => document.removeEventListener('visibilitychange', check);
}

/** Pindah ke halaman masuk Google; setelah itu pengguna kembali ke callback.html. */
export function signInWithGoogle() {
  window.location.assign(new URL('../api/auth.php?action=google', import.meta.url));
}

export async function signInWithEmail(email, password) {
  return post('login', { email: email.trim(), password });
}

/** 'signed_in' kalau langsung masuk, 'confirm_email' kalau link di email harus dibuka dulu. */
export async function signUpWithEmail(fullName, email, password) {
  const { user } = await post('signup', { full_name: fullName.trim(), email: email.trim(), password });
  return user ? 'signed_in' : 'confirm_email';
}

export const resendConfirmation = (email) => post('resend', { email: email.trim() });

/** Tukar ?code=… dari link email / Google dengan sesi login. */
export const exchangeCode = (code) => post('exchange', { code });

export const sendPasswordReset = (email) => post('forgot', { email: email.trim() });

export const updatePassword = (password) => post('password', { password });

export const signOut = () => post('logout', {});

async function post(action, body) {
  status = null; // status login berubah
  return api('auth.php', { method: 'POST', params: { action }, body });
}
