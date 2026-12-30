import { PAGES } from '../config.js';
import { signInWithEmail } from '../auth.js';
import { friendlyError } from '../errors.js';
import {
  clearAlert, initGoogleButton, initPasswordToggles, redirectIfSignedIn, setLoading, showAlert, showSignInOptions,
  validateFields,
} from '../ui.js';
import { validateEmail } from '../validation.js';

const form = document.getElementById('login-form');
const email = document.getElementById('email');
const password = document.getElementById('password');
const submit = document.getElementById('submit');
const alertBox = document.getElementById('alert');

redirectIfSignedIn(alertBox);
showSignInOptions();
initGoogleButton([submit]);
initPasswordToggles();

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return; // prevent double submission

  const valid = validateFields([
    [email, validateEmail(email.value)],
    [password, password.value ? '' : 'Kata sandi wajib diisi.'],
  ]);
  if (!valid) return;

  clearAlert(alertBox);
  setLoading(submit, true, 'Sedang masuk…');
  try {
    await signInWithEmail(email.value, password.value);
    window.location.replace(PAGES.dashboard);
  } catch (error) {
    showAlert(alertBox, friendlyError(error, 'signIn'));
    setLoading(submit, false);
  }
});
