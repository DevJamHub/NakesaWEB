<?php
// Tanggal libur praktik → PracticeSettingsController. Tanggal ini tidak bisa dipesan pasien,
// baik dari link booking maupun dari aplikasi Nakesa Patient.
//   GET         → tanggal libur mulai hari ini, urut tanggal
//   POST        body {closed_on, note}
//   DELETE ?id=
require __DIR__ . '/../app/api.php';

$controller = new PracticeSettingsController(account());
if (method() === 'GET') {
    respond($controller->closures());
}
if (method() === 'POST') {
    respond($controller->addClosure(requestBody()), 201);
}
if (method() === 'DELETE') {
    respond($controller->deleteClosure(requireId()));
}
methodNotAllowed();
