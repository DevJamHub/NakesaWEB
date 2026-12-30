// Booking: confirm / reject / cancel / finish bookings, add manual bookings. Bookings made in the Nakesa
// Patient app notify the patient automatically whenever their status changes (database trigger).
// Finishing a booking can record the payment and save the patient in one step.
import { openMessage, openReschedule } from '../booking-dialogs.js';
import { api, insertRow, updateRow } from '../db.js';
import {
  bindRupiahInput, escapeHtml, formatDate, friendlyDate, parseRupiah, shortTime, todayISO, waLink, waNumber,
} from '../format.js';
import { icon } from '../icons.js';
import { BOOKING_STATUS } from '../practice-utils.js';
import {
  appError, closeDialog, fillForm, formValues, openPopup, refreshNavBadges, startPage, toast, whileSaving,
} from '../shell.js';

const { practice, profession } = await startPage('bookings');
const today = todayISO();
const list = document.getElementById('list');
const statusChips = document.getElementById('status-filter');
let tab = 'upcoming';
let statusFilter = 'all';
let bookings = [];
let patients = [];

/* ---------- Load ---------- */
async function load() {
  // upcoming: today onwards and still open (baru / dikonfirmasi); history: past, finished or cancelled.
  try {
    bookings = await api('bookings.php', { params: { view: tab === 'upcoming' ? 'upcoming' : 'history', date: today } });
  } catch (error) {
    bookings = [];
    toast(appError(error), 'error');
  }
  render();
}

try {
  patients = await api('patients.php');
  document.getElementById('patient-names').innerHTML =
    patients.map((p) => `<option value="${escapeHtml(p.full_name)}">`).join('');
} catch { /* the list still works without suggestions */ }
await load();

document.querySelectorAll('[data-tab]').forEach((button) => {
  button.addEventListener('click', () => {
    tab = button.dataset.tab;
    statusFilter = 'all';
    document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b === button)));
    load();
  });
});

/* ---------- Status filter chips ---------- */

function renderChips() {
  const counts = {};
  for (const b of bookings) counts[b.status] = (counts[b.status] ?? 0) + 1;
  const statuses = Object.keys(BOOKING_STATUS).filter((s) => counts[s]);
  statusChips.hidden = statuses.length < 2; // nothing to choose between
  statusChips.innerHTML = [['all', 'Semua', bookings.length], ...statuses.map((s) => [s, BOOKING_STATUS[s].label, counts[s]])]
    .map(([key, label, count]) => `
      <button type="button" class="chip" data-status="${key}" aria-pressed="${key === statusFilter}">
        ${label} <span class="chip-count">${count}</span>
      </button>`).join('');
}

statusChips.addEventListener('click', (event) => {
  const chip = event.target.closest('[data-status]');
  if (!chip) return;
  statusFilter = chip.dataset.status;
  render();
});

/* ---------- Render ---------- */
function render() {
  if (statusFilter !== 'all' && !bookings.some((b) => b.status === statusFilter)) statusFilter = 'all';
  renderChips();
  const shown = statusFilter === 'all' ? bookings : bookings.filter((b) => b.status === statusFilter);
  if (!shown.length) {
    list.innerHTML = `<div class="card empty-state"><p class="empty-icon">${icon('calendar-days')}</p>
      <p class="muted">${tab === 'upcoming'
        ? 'Belum ada booking. Bagikan link booking supaya pasien bisa daftar sendiri.'
        : 'Belum ada riwayat booking.'}</p></div>`;
    return;
  }
  // Satu panel per tanggal, seperti halaman buku register.
  const dates = [...new Set(shown.map((b) => b.booking_date))];
  list.innerHTML = dates.map((date) => {
    const label = friendlyDate(date);
    const full = formatDate(date);
    return `
      <h2 class="group-label">${label}${label === full ? '' : ` <small>${full}</small>`}</h2>
      <div class="list">${shown.filter((b) => b.booking_date === date).map(card).join('')}</div>`;
  }).join('');
}

function sourceLabel(b) {
  if (b.patient_user_id) return 'Dari aplikasi Nakesa Patient';
  return b.source === 'online' ? 'Dari link booking' : 'Dicatat manual';
}

function card(b) {
  const status = BOOKING_STATUS[b.status];
  const when = `${friendlyDate(b.booking_date)}${b.booking_time ? `, jam ${shortTime(b.booking_time)}` : ''}`;
  const confirmText = `Halo ${b.patient_name}, booking Anda di ${practice.name} untuk ${when} sudah kami konfirmasi. Sampai jumpa!`;
  const chat = (label, text) => `<a class="btn btn-wa btn-small" href="${waLink(b.patient_phone, text)}" target="_blank" rel="noopener"
      aria-label="${label} ${escapeHtml(b.patient_name)} lewat WhatsApp">${icon('message-circle')} ${label}</a>`;
  // Setiap baris: satu tombol utama, satu cara mengabari, sisanya di menu "Pilihan lain".
  const more = `<button type="button" class="btn btn-ghost btn-small" data-action="more" data-id="${b.id}"
      aria-label="Pilihan lain untuk ${escapeHtml(b.patient_name)}" aria-haspopup="dialog">${icon('ellipsis')}</button>`;
  const contact = b.patient_user_id
    ? `<button type="button" class="btn btn-ghost btn-small" data-action="push" data-id="${b.id}">${icon('bell')} Kabari</button>`
    : chat('Kabari', confirmText);
  let actions = '';
  if (b.status === 'baru') {
    actions = `${more}
      <button type="button" class="btn btn-danger-ghost btn-small" data-action="refuse" data-id="${b.id}">Tolak</button>
      <button type="button" class="btn btn-primary btn-small" data-action="confirm" data-id="${b.id}">Konfirmasi</button>`;
  } else if (b.status === 'dikonfirmasi') {
    // "Selesai" baru muncul di hari kunjungannya.
    actions = `${more}${contact}
      ${b.booking_date <= today ? `<button type="button" class="btn btn-primary btn-small" data-action="done" data-id="${b.id}">Selesai</button>` : ''}`;
  } else {
    actions = chat('Chat', '');
  }
  return `
    <article class="item bk-item">
      <p class="bk-time">${b.booking_time ? `<strong>${shortTime(b.booking_time)}</strong>${b.end_time ? `<span>${shortTime(b.end_time)}</span>` : ''}` : '<strong>Antre</strong>'}</p>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 class="item-title">${escapeHtml(b.patient_name)}</h3>
          <span class="badge badge-${status.tone}">${status.label}</span>
        </div>
        <p class="text-[15px] text-body">${escapeHtml(b.service ?? 'Layanan belum dipilih')}</p>
        <p class="item-sub">${escapeHtml(b.patient_phone)}</p>
        <p class="item-sub">${sourceLabel(b)}${b.booked_by ? `, dibuat oleh ${escapeHtml(b.booked_by)}` : ''}</p>
        ${b.complaint ? `<p class="bk-note">“${escapeHtml(b.complaint)}”</p>` : ''}
        ${b.status === 'batal' && b.cancelled_by === 'pasien' ? '<p class="item-sub">Dibatalkan oleh pasien</p>' : ''}
        ${b.status_note ? `<p class="item-sub">Alasan: ${escapeHtml(b.status_note)}</p>` : ''}
      </div>
      <div class="item-actions">${actions}</div>
    </article>`;
}

/* ---------- Actions ---------- */
list.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const booking = bookings.find((b) => b.id === button.dataset.id);
  if (button.dataset.action === 'done') return openDone(booking);
  if (button.dataset.action === 'refuse') return openRefuse(booking);
  if (button.dataset.action === 'push') return openMessage(booking);
  if (button.dataset.action === 'more') return openMore(booking);

  button.disabled = true;
  try {
    await updateRow('bookings', booking.id, { status: 'dikonfirmasi' });
    toast(booking.patient_user_id ? 'Dikonfirmasi. Pasien diberi tahu lewat aplikasinya.' : 'Dikonfirmasi. Tekan “Kabari” untuk memberi tahu pasien.');
    refreshNavBadges();
    await load();
  } catch (error) {
    button.disabled = false;
    toast(appError(error), 'error');
  }
});

/* ---------- Pilihan lain untuk satu booking ---------- */
function openMore(booking) {
  const row = (action, name, title, hint) => `
    <button type="button" class="menu-row" data-choice="${action}">${icon(name)}
      <span><strong>${title}</strong><small>${hint}</small></span></button>`;
  const popup = openPopup({
    title: booking.patient_name,
    body: `<div class="grid gap-1">
      ${row('move', 'calendar-days', 'Ubah jadwal', booking.status === 'baru' ? 'Terima di tanggal atau jam lain' : 'Pindah ke tanggal atau jam lain')}
      ${booking.patient_user_id ? row('push', 'bell', 'Kirim notifikasi', 'Pesan singkat ke HP pasien') : ''}
      <a class="menu-row" href="${waLink(booking.patient_phone, '')}" target="_blank" rel="noopener">${icon('message-circle')}
        <span><strong>Chat WhatsApp</strong><small>${escapeHtml(booking.patient_phone)}</small></span></a>
      <a class="menu-row" href="tel:${escapeHtml(booking.patient_phone.replace(/[^\d+]/g, ''))}">${icon('phone')}
        <span><strong>Telepon</strong><small>${escapeHtml(booking.patient_phone)}</small></span></a>
      ${booking.status === 'dikonfirmasi' ? row('refuse', 'calendar-off', 'Batalkan janji', 'Beri alasan supaya pasien tahu') : ''}
    </div>`,
  });
  popup.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => {
    const { choice } = button.dataset;
    if (choice === 'move') openReschedule(booking, practice, () => { refreshNavBadges(); load(); });
    if (choice === 'push') openMessage(booking);
    if (choice === 'refuse') openRefuse(booking);
  }));
}

/* ---------- Tolak / batalkan, dengan alasan ---------- */
const REASONS = ['Jam itu sudah terisi. Silakan pilih jam lain.', 'Praktik tutup pada hari itu.', 'Layanan ini belum tersedia.'];

function openRefuse(booking) {
  const rejecting = booking.status === 'baru';
  const viaApp = Boolean(booking.patient_user_id);
  const popup = openPopup({
    title: rejecting ? `Tolak booking ${booking.patient_name}?` : `Batalkan janji ${booking.patient_name}?`,
    body: `
      <p class="text-muted">${viaApp
        ? 'Pasien langsung menerima notifikasi di aplikasinya, lengkap dengan alasan di bawah.'
        : 'Setelah ini, kabari pasien lewat WhatsApp.'}</p>
      <div class="field">
        <label for="refuse-note">Alasan${viaApp ? ' untuk pasien' : ''}</label>
        <textarea class="input" id="refuse-note" maxlength="300" rows="3" placeholder="Boleh dikosongkan"></textarea>
      </div>
      <div class="choices" id="refuse-reasons">
        ${REASONS.map((r) => `<button type="button" class="chip !shrink !whitespace-normal text-left" data-reason="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join('')}
      </div>`,
    footer: `<button type="button" class="btn btn-danger" id="refuse-save">${rejecting ? 'Tolak booking' : 'Batalkan janji'}</button>`,
  });
  const note = popup.querySelector('#refuse-note');
  popup.querySelector('#refuse-reasons').addEventListener('click', (event) => {
    const chip = event.target.closest('[data-reason]');
    if (chip) note.value = chip.dataset.reason;
  });
  popup.querySelector('#refuse-save').addEventListener('click', async (event) => {
    try {
      await whileSaving(event.currentTarget, () => updateRow('bookings', booking.id, {
        status: rejecting ? 'ditolak' : 'batal', status_note: note.value.trim() || null,
      }));
      closeDialog(popup);
      toast(`${rejecting ? 'Booking ditolak' : 'Janji dibatalkan'}${viaApp ? '. Pasien sudah diberi tahu.' : ''}`);
      refreshNavBadges();
      await load();
    } catch (error) {
      toast(appError(error), 'error');
    }
  });
}

/* ---------- Finish: payment + save patient ---------- */
const doneDialog = document.getElementById('done-dialog');
const doneForm = document.getElementById('done-form');
const doneError = document.getElementById('done-error');
let finishing = null;
bindRupiahInput(doneForm.amount);

function openDone(booking) {
  finishing = booking;
  const known = findPatient(booking);
  doneForm.reset();
  doneError.hidden = true;
  document.getElementById('done-desc').textContent =
    `${booking.patient_name}, ${booking.service ?? 'layanan belum dipilih'}`;
  // Harga dari menu "Layanan & harga" diisikan dulu; tetap bisa diubah atau dikosongkan.
  const price = ownServices.find((s) => s.name === booking.service)?.price;
  doneForm.amount.value = price ? price.toLocaleString('id-ID') : '';
  doneForm.save_patient.checked = !known;
  doneForm.save_patient.disabled = Boolean(known);
  document.getElementById('save-patient-hint').textContent = known
    ? 'Pasien ini sudah ada di daftar.'
    : 'Supaya data pasien tersimpan untuk kunjungan berikutnya.';
  doneDialog.showModal();
  doneForm.amount.focus();
}

function findPatient(booking) {
  const phone = waNumber(booking.patient_phone);
  return patients.find((p) => (p.phone && waNumber(p.phone) === phone)
    || p.full_name.toLowerCase() === booking.patient_name.toLowerCase());
}

doneForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const amount = parseRupiah(doneForm.amount.value);
  const b = finishing;
  try {
    await whileSaving(document.getElementById('done-save'), async () => {
      await updateRow('bookings', b.id, { status: 'selesai' });
      if (amount > 0) {
        await insertRow('transactions', {
          kind: 'masuk', amount, category: b.service ?? 'Layanan',
          note: `Pasien: ${b.patient_name}`, occurred_on: today,
        });
      }
      if (doneForm.save_patient.checked && !doneForm.save_patient.disabled) {
        patients.push(await insertRow('patients', { full_name: b.patient_name, phone: b.patient_phone }));
      }
    });
    closeDialog(doneDialog);
    toast(amount > 0 ? 'Selesai & pembayaran tercatat' : 'Booking selesai');
    await load();
  } catch (error) {
    doneError.textContent = appError(error);
    doneError.hidden = false;
  }
});

/* ---------- Manual booking ---------- */
const bookingDialog = document.getElementById('booking-dialog');
const bookingForm = document.getElementById('booking-form');
const bookingError = document.getElementById('booking-error');

// Layanan milik praktik (menu "Layanan & harga"); kalau belum ada, layanan standar profesinya.
const ownServices = await api('practice_services.php').catch(() => []);
const services = ownServices.length ? ownServices.filter((s) => s.is_active).map((s) => s.name) : profession.services;
document.getElementById('service-choices').innerHTML = services.map((s) => `
  <label class="choice"><input type="radio" name="service" value="${escapeHtml(s)}"><span>${escapeHtml(s)}</span></label>`).join('');

// Picking a known patient fills in the phone number.
bookingForm.patient_name.addEventListener('change', () => {
  const p = patients.find((x) => x.full_name === bookingForm.patient_name.value);
  if (p?.phone && !bookingForm.patient_phone.value) bookingForm.patient_phone.value = p.phone;
});

function openBooking(prefill = {}) {
  fillForm(bookingForm, { booking_date: today, ...prefill });
  bookingForm.booking_date.min = today;
  bookingError.hidden = true;
  bookingDialog.showModal();
  bookingForm.patient_name.focus();
}

document.getElementById('add').addEventListener('click', () => openBooking());
// ?new=1&name=…&phone=… (from the patient pop-up) opens the form already filled in.
const params = new URLSearchParams(location.search);
if (params.has('new')) {
  openBooking({ patient_name: params.get('name') ?? '', patient_phone: params.get('phone') ?? '' });
}

bookingForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const values = formValues(bookingForm);
  if (!values.patient_name || !values.patient_phone || !values.booking_date) {
    bookingError.textContent = 'Nama, nomor HP, dan tanggal wajib diisi.';
    bookingError.hidden = false;
    return;
  }
  try {
    await whileSaving(document.getElementById('booking-save'), () =>
      insertRow('bookings', { ...values, status: 'dikonfirmasi', source: 'manual' }));
    closeDialog(bookingDialog);
    toast('Booking disimpan');
    await load();
  } catch (error) {
    bookingError.textContent = appError(error);
    bookingError.hidden = false;
  }
});

document.addEventListener('nakesa:new-booking', load); // booking baru masuk selagi halaman terbuka (js/shell.js)
