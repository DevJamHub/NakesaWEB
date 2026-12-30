<?php
// Booking pasien → BookingController. ?date= adalah "hari ini" menurut browser (YYYY-MM-DD).
//   GET ?view=today&date=…           → booking hari itu (selain batal/ditolak), urut jam
//   GET ?view=pending_count&date=…   → {"count": 2}  booking baru yang menunggu konfirmasi
//   GET ?view=upcoming&date=…        → booking yang akan datang (baru/dikonfirmasi)
//   GET ?view=history&date=…         → 100 booking yang sudah lewat, selesai, batal, atau ditolak
//   GET ?view=patient&name=…&phone=… → 10 kunjungan terakhir seorang pasien
//   GET ?view=slots&id=…&date=…      → jam untuk memindahkan booking itu [{start, end, available}]
//   POST / PATCH ?id=
//   POST ?action=reschedule&id=…     body {date, time}  pindah jadwal; pasien dari aplikasi otomatis menerima push
//   POST ?action=message&id=…        body {body}        push ke HP pasien → {"id", "pushed"}
require __DIR__ . '/../app/api.php';

$controller = new BookingController(account());
$date = query('date') ?: todayISO();

if (method() === 'GET') {
    $view = query('view');
    if ($view === 'today') {
        respond($controller->today($date));
    }
    if ($view === 'pending_count') {
        respond($controller->pendingCount($date));
    }
    if ($view === 'upcoming') {
        respond($controller->upcoming($date));
    }
    if ($view === 'history') {
        respond($controller->history($date));
    }
    if ($view === 'patient') {
        respond($controller->patientVisits(query('name'), query('phone')));
    }
    if ($view === 'slots') {
        respond($controller->slots(requireId(), $date));
    }
    respond($controller->index());
}
if (method() === 'POST') {
    if (query('action') === 'reschedule') {
        respond($controller->reschedule(requireId(), requestBody()));
    }
    if (query('action') === 'message') {
        respond($controller->message(requireId(), requestBody()));
    }
    respond($controller->store(requestBody()), 201);
}
if (method() === 'PATCH') {
    respond($controller->update(requireId(), requestBody()));
}
methodNotAllowed();
