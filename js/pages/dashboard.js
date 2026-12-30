// Beranda: papan praktik (buka / tutup), hal yang perlu ditangani, pasien hari ini (bisa langsung
// dikonfirmasi), pemasukan 7 hari, libur nasional terdekat (dari API publik), dan link booking.
import { PAGES } from '../config.js';
import { api, deleteRow, insertRow, updateRow } from '../db.js';
import { IS_DEV } from '../errors.js';
import { DAYS, escapeHtml, formatDate, rupiah, shortTime, todayISO, waLink } from '../format.js';
import { fetchHolidays } from '../holidays.js';
import { icon } from '../icons.js';
import { titledName } from '../professions.js';
import {
  appError, confirmDialog, openPopup, refreshNavBadges, setOpenBadge, startPage, toast,
} from '../shell.js';
import {
  BOOKING_STATUS, EXPIRY_STATUS, STOCK_STATUS, bookingLink, needsAttention,
} from '../practice-utils.js';

const { profile, practice } = await startPage('dashboard');
const $ = (id) => document.getElementById(id);

let today = todayISO();
let todayBookings = []; // today's bookings except cancelled ones, in time order
let pendingCount = 0; // new bookings (today and later) waiting for confirmation
let medicinesToCheck = [];
let hours = [];
let closures = []; // tanggal libur praktik: [{ id, closed_on, note }]
let loadedAt = 0;
let shownNowIndex = -1; // where the "Sekarang" line is in the timeline
let week = []; // [{ date, in, out }] for the last 7 days, today last
let selectedDay = 6;
const toggle = $('open-toggle');
const list = $('today-list');
const bars = $('week-bars');

$('name').textContent = titledName(profile.full_name, profile.profession);
$('board-name').textContent = practice.name;
$('board-sip').textContent = practice.sip_number ? `SIP ${practice.sip_number}` : '';

/* ---------- Greeting and clock ---------- */
// [until hour, greeting]
const PERIODS = [[4, 'Selamat malam'], [11, 'Selamat pagi'], [15, 'Selamat siang'], [19, 'Selamat sore'], [24, 'Selamat malam']];

/** Current local time as "HH:MM", comparable with the database's "HH:MM:SS". */
const nowTime = () => new Date().toTimeString().slice(0, 5);

function tick() {
  const now = new Date();
  $('hello').textContent = `${PERIODS.find(([until]) => now.getHours() < until)[1]},`;
  $('clock').textContent = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  $('today').textContent = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
  if (todayISO() !== today) {
    load(); // a new day began while the page was open
    return;
  }
  showStatus();
  if (loadedAt && nowIndex() !== shownNowIndex) renderToday();
}

/* ---------- Open / closed ---------- */
toggle.checked = practice.is_open;

toggle.addEventListener('change', async () => {
  const isOpen = toggle.checked;
  showStatus();
  try {
    await updateRow('practices', practice.id, { is_open: isOpen });
    practice.is_open = isOpen;
    setOpenBadge(isOpen);
    toast(isOpen ? 'Praktik sekarang BUKA' : 'Praktik sekarang TUTUP');
  } catch (error) {
    toggle.checked = !isOpen;
    showStatus();
    toast(appError(error), 'error');
  }
});

const closureOn = (iso) => closures.find((c) => c.closed_on === iso);

/** Today's practice sessions, e.g. [{ opens_at: '08:00:00', closes_at: '12:00:00' }]. Empty on a day off. */
const todaySessions = () => (closureOn(todayISO()) ? [] : hours.filter((h) => h.day_of_week === new Date().getDay()));

const sessionText = (sessions) => sessions.map((s) => `${shortTime(s.opens_at)}–${shortTime(s.closes_at)}`).join(' dan ');

function showStatus() {
  const isOpen = toggle.checked;
  const card = $('status-card');
  const sessions = todaySessions();
  const time = nowTime();
  const inSession = sessions.some((s) => s.opens_at.slice(0, 5) <= time && time < s.closes_at.slice(0, 5));
  const afterHours = sessions.length > 0 && time >= sessions.at(-1).closes_at.slice(0, 5);

  if (loadedAt) {
    const dayOff = closureOn(todayISO());
    if (dayOff) $('board-hours').textContent = `Hari ini libur${dayOff.note ? ` (${dayOff.note})` : ''}`;
    else if (!hours.length) $('board-hours').innerHTML = `Jadwal belum diatur. <a class="text-white" href="${PAGES.practice}">Atur jadwal praktik</a>`;
    else $('board-hours').textContent = sessions.length ? `Hari ini buka ${sessionText(sessions)}` : 'Hari ini tidak ada jadwal praktik';
  }

  card.classList.toggle('is-open', isOpen);
  card.classList.toggle('is-nudge', inSession !== isOpen && (inSession || afterHours));
  $('status-title').textContent = isOpen ? 'Praktik buka' : 'Praktik tutup';
  let hint;
  if (isOpen) hint = afterHours ? 'Jam praktik hari ini sudah lewat. Geser untuk menutup.' : 'Pasien melihat status ini di halaman booking.';
  else hint = inSession ? 'Sekarang jam praktik Anda. Geser untuk membuka.' : 'Geser saat Anda mulai praktik.';
  $('status-hint').textContent = hint;
}

/* ---------- Load everything ---------- */
async function load() {
  today = todayISO();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  try {
    const [bookings, pending, money, patients, medicines, practiceHours, daysOff] = await Promise.all([
      api('bookings.php', { params: { view: 'today', date: today } }),
      api('bookings.php', { params: { view: 'pending_count', date: today } }),
      api('transactions.php', { params: { from: todayISO(-6) } }),
      api('patients.php', { params: { view: 'counts', since: weekAgo } }),
      // The medicine card is a hint: if it can't load, the rest of Beranda still shows.
      api('medicine_inventory.php').then((rows) => rows.filter((m) => m.is_active)).catch(() => []),
      api('practice_hours.php'),
      api('practice_closures.php').catch(() => []),
    ]);
    const patientCount = patients.total;
    const newPatients = patients.since;
    todayBookings = bookings;
    pendingCount = pending.count;
    medicinesToCheck = medicines.filter(needsAttention);
    hours = practiceHours;
    closures = daysOff;
    loadedAt = Date.now();

    renderStats({ money, patientCount, newPatients });
    renderWeek(money);
    renderTodo();
    renderToday();
    showStatus();
    if (holidays) renderHolidays(); // practice hours may have changed the "Ada jadwal praktik" notes
  } catch (error) {
    toast(appError(error), 'error');
  }
}

/* ---------- Perlu ditangani ---------- */
/** Satu baris: angka, judul, keterangan. Menuju halaman lain (href) atau membuka daftar di sini (action). */
function todoRow({ count, title, hint, href, action, tone }) {
  const inner = `<span class="todo-count">${count}</span>
    <span class="min-w-0"><strong>${title}</strong><small>${hint}</small></span>${icon('chevron-right')}`;
  return href
    ? `<a class="todo-row is-${tone}" href="${href}">${inner}</a>`
    : `<button type="button" class="todo-row is-${tone}" data-todo="${action}" aria-haspopup="dialog">${inner}</button>`;
}

function renderTodo() {
  const rows = [];
  if (pendingCount) {
    rows.push({ count: pendingCount, title: 'Booking menunggu konfirmasi', hint: 'Pasien belum tahu janjinya diterima', href: PAGES.bookings, tone: 'urgent' });
  }
  const waiting = todayBookings.filter((b) => b.status === 'dikonfirmasi').length;
  if (waiting) {
    rows.push({ count: waiting, title: 'Pasien belum dilayani hari ini', hint: 'Tandai selesai untuk mencatat pembayaran', href: PAGES.bookings, tone: 'normal' });
  }
  const unusable = medicinesToCheck.filter((m) => m.stock_status === 'habis' || m.expiry_status === 'kedaluwarsa').length;
  if (medicinesToCheck.length) {
    rows.push({
      count: medicinesToCheck.length, title: 'Obat perlu dicek', action: 'medicines', tone: 'warn',
      hint: unusable ? `${unusable} habis atau kedaluwarsa` : 'Stok menipis atau segera kedaluwarsa',
    });
  }
  const box = $('todo-list');
  box.removeAttribute('aria-busy');
  box.innerHTML = rows.length
    ? rows.map(todoRow).join('')
    : `<div class="todo-empty">${icon('circle-check')}<p>Tidak ada yang tertunda. Booking baru akan muncul di sini.</p></div>`;
}

/* ---------- Angka hari ini ---------- */
function renderStats({ money, patientCount, newPatients }) {
  const incomeOn = (date) => money.filter((t) => t.kind === 'masuk' && t.occurred_on === date)
    .reduce((sum, t) => sum + t.amount, 0);
  const income = incomeOn(today);
  const yesterday = incomeOn(todayISO(-1));

  $('stat-income').textContent = rupiah(income);
  $('stat-patients').textContent = patientCount;
  $('note-income').textContent = `Kemarin ${rupiah(yesterday)}`;
  $('note-patients').textContent = newPatients ? `${newPatients} baru minggu ini` : 'Belum ada yang baru minggu ini';
}

/* ---------- Today's patients (timeline) ---------- */
/** Where the "Sekarang" line goes: before the first booking that is still to come (-1 = no line). */
function nowIndex() {
  if (!todayBookings.some((b) => b.booking_time)) return -1;
  const time = nowTime();
  const next = todayBookings.findIndex((b) => !b.booking_time || b.booking_time.slice(0, 5) > time);
  return next === -1 ? todayBookings.length : next;
}

function renderToday() {
  const total = todayBookings.length;
  const done = todayBookings.filter((b) => b.status === 'selesai').length;
  list.removeAttribute('aria-busy');
  $('today-sub').textContent = total ? `${done} dari ${total} sudah dilayani` : 'Urut sesuai jam booking';

  if (!total) {
    shownNowIndex = -1;
    list.innerHTML = `
      <li class="empty-state">
        <p class="empty-icon">${icon('calendar-days')}</p>
        <p class="muted">Belum ada pasien booking hari ini.</p>
        <div class="row justify-center">
          <a class="btn btn-ghost btn-small" href="#share">Bagikan link booking</a>
          <a class="btn btn-primary btn-small" href="${PAGES.bookings}?new=1">${icon('plus')} Tambah booking</a>
        </div>
      </li>`;
    return;
  }

  shownNowIndex = nowIndex();
  const nowLine = '<li class="tl-now">Sekarang</li>';
  list.innerHTML = todayBookings.map((b, i) => (i === shownNowIndex ? nowLine : '') + timelineItem(b)).join('')
    + (shownNowIndex === total ? nowLine : '');
}

function timelineItem(b) {
  const status = BOOKING_STATUS[b.status];
  let action = '';
  if (b.status === 'baru') {
    action = `<button type="button" class="btn btn-primary btn-small" data-confirm="${b.id}">Konfirmasi</button>`;
  } else if (b.status === 'dikonfirmasi') {
    action = `<a class="btn btn-wa btn-small" href="${waLink(b.patient_phone, confirmMessage(b))}" target="_blank" rel="noopener"
      aria-label="Kabari ${escapeHtml(b.patient_name)} lewat WhatsApp">${icon('message-circle')} Kabari</a>`;
  }
  return `
    <li class="tl-item" data-status="${b.status}">
      <span class="tl-time">${b.booking_time ? shortTime(b.booking_time) : 'Antre'}</span>
      <div class="tl-card">
        <button type="button" class="tl-open" data-booking="${b.id}" aria-haspopup="dialog">
          <span class="tl-name">${escapeHtml(b.patient_name)}</span>
          <span class="tl-sub">${escapeHtml(b.service ?? 'Layanan')}${b.patient_user_id ? ', dari aplikasi' : b.source === 'online' ? ', booking online' : ''}</span>
        </button>
        <div class="tl-side">
          <span class="badge badge-${status.tone}">${status.label}</span>
          ${action}
        </div>
      </div>
    </li>`;
}

const confirmMessage = (b) =>
  `Halo ${b.patient_name}, booking Anda di ${practice.name} untuk hari ini${b.booking_time ? `, jam ${shortTime(b.booking_time)}` : ''}`
  + ' sudah kami konfirmasi. Sampai jumpa! 🙏';

list.addEventListener('click', async (event) => {
  const confirmButton = event.target.closest('[data-confirm]');
  if (confirmButton) {
    const booking = todayBookings.find((b) => b.id === confirmButton.dataset.confirm);
    confirmButton.disabled = true;
    confirmButton.textContent = 'Menyimpan…';
    try {
      await updateRow('bookings', booking.id, { status: 'dikonfirmasi' });
      booking.status = 'dikonfirmasi';
      pendingCount = Math.max(0, pendingCount - 1);
      renderToday();
      renderTodo();
      refreshNavBadges();
      toast(booking.patient_user_id ? 'Dikonfirmasi. Pasien diberi tahu lewat aplikasinya.' : 'Dikonfirmasi. Tekan “Kabari” untuk memberi tahu pasien.');
    } catch (error) {
      confirmButton.disabled = false;
      confirmButton.textContent = 'Konfirmasi';
      toast(appError(error), 'error');
    }
    return;
  }

  // Tap a booking → its details, with WhatsApp and a shortcut to the Booking page.
  const item = event.target.closest('[data-booking]');
  if (!item) return;
  const b = todayBookings.find((x) => x.id === item.dataset.booking);
  const status = BOOKING_STATUS[b.status];
  const rows = [
    ['Jam', b.booking_time ? shortTime(b.booking_time) : 'Belum ditentukan'],
    ['Layanan', b.service ?? 'Layanan'],
    ['No. HP / WA', b.patient_phone],
    ['Daftar lewat', b.patient_user_id ? 'Aplikasi Nakesa Patient' : b.source === 'online' ? 'Link booking' : 'Dicatat manual'],
  ];
  openPopup({
    title: b.patient_name,
    body: `
      <span class="badge badge-${status.tone} justify-self-start">${status.label}</span>
      <dl class="detail-list">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>
      ${b.complaint ? `<div class="note-box">${escapeHtml(b.complaint)}</div>` : ''}`,
    footer: `
      <a class="btn btn-wa" href="${waLink(b.patient_phone)}" target="_blank" rel="noopener">${icon('message-circle')} Chat WhatsApp</a>
      <a class="btn btn-ghost" href="${PAGES.prescriptions}?new=1&patient=${encodeURIComponent(b.patient_name)}&booking=${b.id}">${icon('clipboard-list')} Buat resep</a>
      <a class="btn btn-ghost" href="${PAGES.bookings}">Buka halaman Booking</a>`,
  });
});

/* ---------- Income of the last 7 days ---------- */
/** 1250000 → "1,3jt" (short labels for the chart). */
function shortRupiah(amount) {
  const short = (value, unit) => `${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}${unit}`;
  if (amount >= 1e9) return short(amount / 1e9, 'M');
  if (amount >= 1e6) return short(amount / 1e6, 'jt');
  if (amount >= 1e3) return short(amount / 1e3, 'rb');
  return String(amount);
}

/** Round the top of the chart up to a clean number: 1, 2 or 5 × 10ⁿ. */
function niceMax(value) {
  if (value <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => value <= s * power);
  return step * power;
}

function renderWeek(money) {
  week = Array.from({ length: 7 }, (_, k) => ({ date: todayISO(k - 6), in: 0, out: 0 }));
  for (const t of money) {
    const day = week.find((d) => d.date === t.occurred_on);
    if (day) day[t.kind === 'masuk' ? 'in' : 'out'] += t.amount;
  }
  const max = niceMax(Math.max(...week.map((d) => d.in)));
  const [top, middle] = $('week-lines').children;
  top.dataset.label = max ? shortRupiah(max) : '';
  middle.dataset.label = max ? shortRupiah(max / 2) : '';

  bars.innerHTML = week.map((d, i) => {
    const weekday = DAYS[new Date(`${d.date}T00:00:00`).getDay()];
    return `
      <button type="button" class="week-col${i === 6 ? ' is-today' : ''}" data-day="${i}"
        aria-label="${dayName(i)}: pemasukan ${rupiah(d.in)}">
        <span class="week-plot" data-height="${max ? d.in / max : 0}">
          <span class="week-cap">${d.in ? shortRupiah(d.in) : ''}</span><span class="week-bar"></span>
        </span>
        <span class="week-day">${weekday.slice(0, 3)}</span>
      </button>`;
  }).join('');
  // Grow the bars from the baseline.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    bars.querySelectorAll('.week-plot').forEach((plot) => plot.style.setProperty('--h', plot.dataset.height));
  }));

  const totalIn = week.reduce((sum, d) => sum + d.in, 0);
  const totalOut = week.reduce((sum, d) => sum + d.out, 0);
  $('week-in').textContent = rupiah(totalIn);
  $('week-out').textContent = rupiah(totalOut);
  $('week-balance').textContent = `${totalIn < totalOut ? '−' : ''}${rupiah(Math.abs(totalIn - totalOut))}`;
  selectDay(selectedDay);
}

function dayName(i) {
  if (i === 6) return 'Hari ini';
  if (i === 5) return 'Kemarin';
  return formatDate(week[i].date, { weekday: 'long', day: 'numeric', month: 'short' });
}

function selectDay(i) {
  selectedDay = i;
  bars.querySelectorAll('.week-col').forEach((col) => {
    const selected = Number(col.dataset.day) === i;
    col.classList.toggle('is-selected', selected);
    col.setAttribute('aria-pressed', String(selected));
  });
  const day = week[i];
  const readout = $('week-readout');
  if (!week.some((d) => d.in)) {
    readout.innerHTML = '<strong>Rp 0</strong><span>Belum ada uang masuk 7 hari terakhir</span>';
    return;
  }
  readout.innerHTML = `<strong>${rupiah(day.in)}</strong>
    <span>${dayName(i)}${day.out ? `, keluar ${rupiah(day.out)}` : ''}</span>`;
}

bars.addEventListener('click', (event) => {
  const col = event.target.closest('[data-day]');
  if (col) selectDay(Number(col.dataset.day));
});
bars.addEventListener('pointerover', (event) => {
  const col = event.target.closest('[data-day]');
  if (col && event.pointerType === 'mouse') selectDay(Number(col.dataset.day));
});
bars.addEventListener('focusin', (event) => {
  const col = event.target.closest('[data-day]');
  if (col) selectDay(Number(col.dataset.day));
});
bars.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse') selectDay(6);
});

/* ---------- Medicines to check ---------- */
// "Obat perlu dicek" opens the list right here instead of leaving the page.
function showMedicines() {
  openPopup({
    title: 'Obat perlu dicek',
    body: medicinesToCheck.length
      ? `<div>${medicinesToCheck.map((m) => {
        const expiry = m.nearest_expiry ? `, kedaluwarsa ${formatDate(m.nearest_expiry, { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
        const badges = [
          m.stock_status !== 'aman' ? `<span class="badge badge-${STOCK_STATUS[m.stock_status].tone}">${STOCK_STATUS[m.stock_status].label}</span>` : '',
          m.expiry_status !== 'aman' ? `<span class="badge badge-${EXPIRY_STATUS[m.expiry_status].tone}">${EXPIRY_STATUS[m.expiry_status].label}</span>` : '',
        ].join('');
        return `
          <a class="mini-row text-inherit no-underline" href="${PAGES.medicine}?id=${m.id}">
            <div>
              <div class="item-title">${escapeHtml(m.generic_name)}</div>
              <div class="item-sub">Sisa ${m.stock} ${escapeHtml(m.unit)}${expiry}</div>
            </div>
            <span class="flex flex-wrap justify-end gap-1">${badges}</span>
          </a>`;
      }).join('')}</div>`
      : `<div class="empty-state"><p class="empty-icon">${icon('circle-check')}</p><p class="muted">Semua obat aman.</p></div>`,
    footer: `<a class="btn btn-primary" href="${PAGES.medicines}?filter=check">Buka daftar obat</a>`,
  });
}

$('todo-list').addEventListener('click', (event) => {
  if (event.target.closest('[data-todo="medicines"]')) showMedicines();
});

/* ---------- Libur nasional terdekat (Week 4: data dari API) ---------- */
// Task 01 (Connect to API) ada di ../holidays.js: fetch → cek response.ok → response.json() → olah data.
// Gaya Single Page Application: data diambil di belakang layar lalu hanya kartu ini yang diperbarui,
// halaman tidak pernah di-refresh (juga saat menekan "Muat ulang" atau "Coba lagi").
const holidayList = $('holiday-list');
const holidayStatus = $('holiday-status');
const holidayReload = $('holiday-reload');
let holidays = null; // all national holidays from the API; null while loading or after an error

/** Status pill under the title: 'loading' | 'ok' | 'error'. */
function setHolidayStatus(state, text) {
  holidayStatus.dataset.state = state;
  holidayStatus.textContent = text;
}

/* ---------- Week 4 · Task 03: Handle API State (loading, berhasil, gagal) ---------- */
async function loadHolidays() {
  // LOADING: spinner + teks selama request berjalan.
  holidays = null;
  holidayReload.disabled = true;
  holidayList.setAttribute('aria-busy', 'true');
  setHolidayStatus('loading', 'Memuat…');
  holidayList.innerHTML = `
    <li class="empty-state">
      <span class="spinner" aria-hidden="true"></span>
      <p class="muted">Mengambil data libur nasional…</p>
    </li>`;

  try {
    holidays = await fetchHolidays();
    // BERHASIL: tanda hijau + jam dimuat, lalu data ditampilkan.
    const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    setHolidayStatus('ok', `Data dimuat pukul ${time}`);
    renderHolidays();
  } catch (error) {
    // GAGAL: pesan yang mudah dipahami + tombol untuk mencoba lagi.
    if (IS_DEV) console.error('[holidays]', error);
    setHolidayStatus('error', 'Gagal dimuat');
    holidayList.innerHTML = `
      <li class="empty-state">
        <p class="empty-icon">${icon('triangle-alert')}</p>
        <p class="font-semibold text-ink">Gagal mengambil data libur nasional</p>
        <p class="muted">Periksa koneksi internet Anda, lalu coba lagi.</p>
        <button type="button" class="btn btn-primary btn-small" data-retry>${icon('refresh-cw')} Coba lagi</button>
      </li>`;
  } finally {
    holidayList.removeAttribute('aria-busy');
    holidayReload.disabled = false;
  }
}

/* ---------- Week 4 · Task 02: Display API Data ---------- */
const HOLIDAYS_SHOWN = 4;

/** Days from today to an ISO date: 0 = today. */
const daysUntil = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${todayISO()}T00:00:00`)) / 86_400_000);

function countdown(iso) {
  const days = daysUntil(iso);
  if (days === 0) return 'Hari ini';
  if (days === 1) return 'Besok';
  return `${days} hari lagi`;
}

function renderHolidays() {
  // Saring di sini (bukan saat fetch) supaya tetap benar kalau halaman terbuka melewati tengah malam.
  const upcoming = holidays.filter((h) => h.date >= todayISO()).slice(0, HOLIDAYS_SHOWN);
  if (!upcoming.length) {
    holidayList.innerHTML = `
      <li class="empty-state">
        <p class="empty-icon">${icon('calendar-days')}</p>
        <p class="muted">Belum ada data libur nasional berikutnya.</p>
      </li>`;
    return;
  }

  // Array of objects → forEach → template literal → HTML → DOM.
  let html = '';
  upcoming.forEach((holiday) => {
    const date = new Date(`${holiday.date}T00:00:00`);
    // Gabungkan dengan data praktik dari server NAKESA: apakah hari itu ada jadwal praktik?
    const sessions = hours.filter((h) => h.day_of_week === date.getDay());
    const badges = [
      holiday.jointLeave ? '<span class="badge badge-blue">Cuti bersama</span>' : '',
      holiday.tentative ? '<span class="badge badge-gray">Tanggal belum pasti</span>' : '',
    ].join('');
    // Tanggal merah yang bertepatan dengan hari praktik: bisa langsung diliburkan dari sini, sehingga tanggal
    // itu tidak bisa dipesan lagi dari link booking maupun aplikasi pasien.
    const dayOff = closureOn(holiday.date);
    let practiceNote = '';
    if (dayOff) {
      practiceNote = `<p class="holiday-note is-off">Praktik libur. Pasien tidak bisa booking tanggal ini.
        <button type="button" class="link-btn" data-open-day="${dayOff.id}">Batalkan libur</button></p>`;
    } else if (sessions.length) {
      practiceNote = `<p class="holiday-note">Jadwal Anda hari itu ${sessionText(sessions)}.
        <button type="button" class="link-btn" data-close-day="${holiday.date}" data-name="${escapeHtml(holiday.name)}">Liburkan praktik</button></p>`;
    }

    html += `
      <li class="holiday-item">
        <span class="holiday-date" aria-hidden="true">
          <strong>${date.getDate()}</strong>
          <small>${date.toLocaleDateString('id-ID', { month: 'short' })}</small>
        </span>
        <div class="min-w-0 flex-1">
          <p class="item-title">${escapeHtml(holiday.name)}</p>
          <p class="item-sub">${formatDate(holiday.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, <strong class="whitespace-nowrap text-ink">${countdown(holiday.date).toLowerCase()}</strong></p>
          ${badges ? `<div class="mt-1.5 flex flex-wrap gap-1.5">${badges}</div>` : ''}
          ${practiceNote}
        </div>
      </li>`;
  });
  holidayList.innerHTML = html;
}

holidayReload.addEventListener('click', loadHolidays);
holidayList.addEventListener('click', async (event) => {
  if (event.target.closest('[data-retry]')) return loadHolidays();
  const close = event.target.closest('[data-close-day]');
  const open = event.target.closest('[data-open-day]');
  if (!close && !open) return;
  try {
    if (close) {
      const date = close.dataset.closeDay;
      const ok = await confirmDialog({
        icon: 'calendar-off', tone: 'primary', title: `Liburkan praktik ${formatDate(date, { day: 'numeric', month: 'long' })}?`,
        message: 'Tanggal ini tidak bisa dipesan lagi. Booking yang sudah ada tetap tercatat, jadi kabari pasiennya.',
        confirmLabel: 'Ya, liburkan',
      });
      if (!ok) return;
      closures.push(await insertRow('practice_closures', { closed_on: date, note: close.dataset.name.slice(0, 120) }));
      toast('Praktik diliburkan pada tanggal itu');
    } else {
      await deleteRow('practice_closures', open.dataset.openDay);
      closures = closures.filter((c) => c.id !== open.dataset.openDay);
      toast('Libur dibatalkan. Tanggal itu bisa dipesan lagi.');
    }
    renderHolidays();
    showStatus();
  } catch (error) {
    toast(appError(error), 'error');
  }
});

/* ---------- Booking link: QR code + copy ---------- */
const link = bookingLink(practice);
$('booking-link').textContent = link;
$('booking-link').title = link;
$('open-link').href = link;
$('booking-off').hidden = practice.booking_enabled;
$('phone-missing').hidden = Boolean(practice.phone) || !practice.booking_enabled;
$('share-wa').href = `https://wa.me/?text=${encodeURIComponent(`Booking ${practice.name} bisa lewat link ini ya: ${link}`)}`;

// The QR library comes from a CDN; if it can't load, the rest of the page still works.
const qr = import('../qr.js');
const qrBox = $('booking-qr');
const qrLabel = `QR code booking ${practice.name}`;
const poster = { title: practice.name, fileName: `QR booking ${practice.name}.png` };
qr.then(({ qrSvg }) => { qrBox.innerHTML = qrSvg(link, qrLabel); })
  .catch(() => { qrBox.innerHTML = '<span class="p-3 text-center text-xs text-muted">QR belum bisa dimuat. Periksa internet.</span>'; });

async function downloadQr() {
  try {
    const { downloadQrPoster } = await qr;
    await downloadQrPoster(link, poster);
    toast('QR code diunduh. Cetak dan tempel di ruang praktik.');
  } catch {
    toast('QR code belum bisa diunduh. Periksa internet lalu coba lagi.', 'error');
  }
}
$('download-qr').addEventListener('click', downloadQr);

// Tap the QR code → a big one, to show the screen to a patient who scans it right there.
qrBox.addEventListener('click', async () => {
  let svg;
  try {
    svg = (await qr).qrSvg(link, qrLabel);
  } catch {
    return;
  }
  const popup = openPopup({
    title: 'Scan untuk booking',
    body: `<div class="qr-big">${svg}</div>
      <p class="text-center text-muted">Tunjukkan layar ini ke pasien. Pasien scan dengan kamera HP, lalu isi data booking.</p>`,
    footer: `<button type="button" class="btn btn-ghost" id="popup-download-qr">${icon('download')} Unduh QR untuk dicetak</button>`,
  });
  popup.querySelector('#popup-download-qr').addEventListener('click', downloadQr);
});

const copyButton = $('copy-link');
let copiedTimer;
copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(link);
    copyButton.innerHTML = `${icon('check')} Tersalin`;
    copyButton.classList.add('is-copied');
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      copyButton.innerHTML = `${icon('copy')} Salin link`;
      copyButton.classList.remove('is-copied');
    }, 2000);
    toast('Link disalin');
  } catch {
    toast('Tidak bisa menyalin otomatis. Tekan lama link untuk menyalin.', 'error');
  }
});

/* ---------- Start ---------- */
tick();
// Tick right after every new minute, so the clock never lags.
(function everyMinute() {
  setTimeout(() => { tick(); everyMinute(); }, 60_000 - (Date.now() % 60_000) + 50);
})();
loadHolidays(); // runs alongside load(): the holiday API and the NAKESA API are fetched at the same time
await load();

// Coming back to the app later (e.g. after replying on WhatsApp) shows fresh numbers.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - loadedAt > 60_000) load();
});
document.addEventListener('nakesa:new-booking', load); // booking baru masuk selagi halaman terbuka (js/shell.js)
