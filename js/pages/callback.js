// Halaman tujuan setelah masuk dengan Google atau setelah membuka link konfirmasi di email.
// Alamatnya berisi ?code=… (kode sekali pakai) atau ?error=… kalau prosesnya gagal / dibatalkan.
import { exchangeCode, getSession } from '../auth.js';
import { PAGES } from '../config.js';
import { friendlyError, messageForCode } from '../errors.js';

const params = new URLSearchParams(`${window.location.search}&${window.location.hash.slice(1)}`);
const code = params.get('code');
const providerError = params.get('error');

window.history.replaceState(null, '', window.location.pathname); // kode sekali pakai tidak tertinggal di alamat

if (providerError) {
  const cancelled = providerError === 'access_denied' && !params.get('error_code');
  showError(cancelled ? 'Proses masuk dibatalkan.' : messageForCode(params.get('error_code')));
} else {
  try {
    if (code) await exchangeCode(code);
    if (await getSession({ fresh: true })) window.location.replace(PAGES.dashboard);
    else showError();
  } catch (error) {
    showError(friendlyError(error, 'callback'));
  }
}

function showError(message) {
  if (message) document.getElementById('callback-error').textContent = message;
  document.getElementById('loader').hidden = true;
  document.getElementById('content').hidden = false;
}
