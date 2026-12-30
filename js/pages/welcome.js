import { initGoogleButton, redirectIfSignedIn, showSignInOptions } from '../ui.js';

redirectIfSignedIn(document.getElementById('alert'));
showSignInOptions();
initGoogleButton();
