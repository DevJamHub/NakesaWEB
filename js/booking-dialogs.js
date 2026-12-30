// Dua pop-up untuk satu booking (halaman Booking): mengubah jadwal, dan mengirim notifikasi ke HP pasien.
// Pasien yang memesan lewat aplikasi Nakesa Patient (booking.patient_user_id) otomatis menerima push kalau
// jadwalnya berubah; pasien lain perlu dikabari lewat WhatsApp.
import { api } from './db.js';
import { escapeHtml, formatDate, shortTime, todayISO, waLink } from './format.js';
import { icon } from './icons.js';
import { appError, closeDialog, openPopup, toast, whileSaving } from './shell.js';

const MAX_MESSAGE = 200; // sama dengan practice_send_message() di database

const scheduleOf = (b) => `${formatDate(b.booking_date)}${b.booking_time ? `, jam ${shortTime(b.booking_time)}` : ''}`;

/** Pindahkan booking ke tanggal / jam lain. `onSaved(booking)` dipanggil dengan booking yang sudah berubah. */
export function openReschedule(booking, practice, onSaved) {
  const viaApp = Boolean(booking.patient_user_id);
  const popup = openPopup({
    title: `Ubah jadwal ${booking.patient_name}`,
    body: `
      <p class="text-muted">Jadwal sekarang: <strong class="font-semibold text-ink">${scheduleOf(booking)}</strong></p>
      <div class="form-error" id="move-error" role="alert" hidden></div>
      <div class="field">
        <label for="move-date">Tanggal baru</label>
        <input class="input" id="move-date" type="date" min="${todayISO()}" max="${todayISO(60)}"
          value="${booking.booking_date < todayISO() ? todayISO() : booking.booking_date}">
      </div>
      <fieldset class="field">
        <legend class="field-label mb-1.5">Jam baru</legend>
        <div id="move-slots" aria-live="polite"></div>
      </fieldset>
      <p class="field-hint">${viaApp
        ? 'Pasien langsung menerima notifikasi jadwal barunya di HP.'
        : 'Setelah disimpan, kabari pasien lewat WhatsApp.'}</p>`,
    footer: '<button type="button" class="btn btn-primary" id="move-save" disabled>Simpan jadwal baru</button>',
  });
  const date = popup.querySelector('#move-date');
  const slots = popup.querySelector('#move-slots');
  const save = popup.querySelector('#move-save');
  const errorBox = popup.querySelector('#move-error');

  async function loadSlots() {
    const iso = date.value;
    save.disabled = true;
    errorBox.hidden = true;
    slots.innerHTML = '<p class="text-sm text-muted">Memuat jam…</p>';
    let list;
    try {
      list = await api('bookings.php', { params: { view: 'slots', id: booking.id, date: iso } });
    } catch (error) {
      slots.innerHTML = `<p class="text-sm text-red">${escapeHtml(appError(error))}</p>`;
      return;
    }
    if (date.value !== iso) return; // tanggalnya sudah diganti lagi
    const same = (s) => iso === booking.booking_date && s.start === booking.booking_time?.slice(0, 5);
    slots.innerHTML = list.length
      ? `<div class="grid grid-cols-4 gap-2 sm:grid-cols-6">${list.map((s) => {
        const off = !s.available || same(s);
        return `<label class="choice"><input type="radio" name="move-time" value="${s.start}" ${off ? 'disabled' : ''}>
          <span class="w-full justify-center px-2 tabular-nums ${off ? 'cursor-not-allowed line-through opacity-40 hover:bg-surface' : ''}"
            ${same(s) ? 'title="Jadwal sekarang"' : ''}>${shortTime(s.start)}</span></label>`;
      }).join('')}</div>`
      : '<p class="text-[15px] text-muted">Tidak ada jam praktik di tanggal ini. Pilih tanggal lain.</p>';
  }
  date.addEventListener('change', loadSlots);
  slots.addEventListener('change', () => { save.disabled = false; });
  loadSlots();

  save.addEventListener('click', async () => {
    const time = popup.querySelector('[name="move-time"]:checked')?.value;
    if (!time) return;
    try {
      const moved = await whileSaving(save, () => api('bookings.php', {
        method: 'POST', params: { action: 'reschedule', id: booking.id }, body: { date: date.value, time },
      }));
      if (viaApp) {
        closeDialog(popup);
        toast('Jadwal diubah. Pasien sudah diberi tahu.');
      } else {
        const text = `Halo ${booking.patient_name}, jadwal Anda di ${practice.name} dipindah ke ${scheduleOf(moved)}. Mohon kabari kalau tidak bisa.`;
        openPopup({
          title: 'Jadwal diubah',
          body: `<p>${escapeHtml(booking.patient_name)} dipindah ke <strong class="text-ink">${scheduleOf(moved)}</strong>. Kabari pasien supaya tidak datang di jam lama.</p>`,
          footer: `<a class="btn btn-wa" href="${waLink(booking.patient_phone, text)}" target="_blank" rel="noopener">${icon('message-circle')} Kabari lewat WhatsApp</a>`,
        });
      }
      onSaved(moved);
    } catch (error) {
      errorBox.textContent = appError(error);
      errorBox.hidden = false;
      const message = errorBox.textContent;
      await loadSlots(); // jam yang tadi kosong mungkin baru saja dipesan orang lain
      errorBox.textContent = message;
      errorBox.hidden = false;
    }
  });
}

const TEMPLATES = [
  'Antrean mundur sekitar 30 menit. Mohon menyesuaikan jam datang.',
  'Mohon datang 10 menit lebih awal.',
  'Jangan lupa membawa buku periksa atau hasil pemeriksaan terakhir.',
];

/** Push jarak jauh ke HP pasien. Hanya untuk booking dari aplikasi Nakesa Patient. */
export function openMessage(booking) {
  const popup = openPopup({
    title: `Kirim notifikasi ke ${booking.booked_by ?? booking.patient_name}`,
    body: `
      <div class="form-error" id="push-error" role="alert" hidden></div>
      <div class="field">
        <label for="push-body">Pesan</label>
        <textarea class="input" id="push-body" maxlength="${MAX_MESSAGE}" rows="3" aria-describedby="push-hint"></textarea>
        <p class="field-hint flex justify-between gap-3" id="push-hint">
          <span>Bisa terbaca di layar kunci HP pasien. Jangan tulis keluhan atau hasil periksa.</span>
          <span class="shrink-0 tabular-nums" id="push-count">0/${MAX_MESSAGE}</span></p>
      </div>
      <div class="choices" id="push-templates">
        ${TEMPLATES.map((t) => `<button type="button" class="chip !shrink !whitespace-normal py-1.5 text-left">${t}</button>`).join('')}
      </div>`,
    footer: `<button type="button" class="btn btn-primary" id="push-send">${icon('bell')} Kirim notifikasi</button>`,
  });
  const body = popup.querySelector('#push-body');
  const errorBox = popup.querySelector('#push-error');
  const count = () => { popup.querySelector('#push-count').textContent = `${body.value.length}/${MAX_MESSAGE}`; };
  body.addEventListener('input', count);
  popup.querySelector('#push-templates').addEventListener('click', (event) => {
    const chip = event.target.closest('button');
    if (!chip) return;
    body.value = chip.textContent.trim();
    count();
    body.focus();
  });
  popup.querySelector('#push-send').addEventListener('click', async (event) => {
    errorBox.hidden = true;
    try {
      const { pushed } = await whileSaving(event.currentTarget, () => api('bookings.php', {
        method: 'POST', params: { action: 'message', id: booking.id }, body: { body: body.value },
      }));
      closeDialog(popup);
      toast(pushed
        ? 'Notifikasi terkirim ke HP pasien.'
        : 'Pesan masuk ke aplikasi pasien. Notifikasi di HP-nya belum diizinkan.');
    } catch (error) {
      errorBox.textContent = appError(error);
      errorBox.hidden = false;
    }
  });
  body.focus();
}
