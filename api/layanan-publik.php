<?php
// Kisaran harga layanan untuk halaman publik /layanan/ (tanpa login) → PublicBookingController.
//   GET → {"data": [{nama, profesi: ["Bidan"], jumlah_praktik, harga, harga_maks, durasi_menit}, …]}
// Di laptop halaman itu memakai REST API Laravel (Week 14); file ini dipakai kalau Laravel tidak berjalan dan di server.
require __DIR__ . '/../app/api.php';

if (method() !== 'GET') {
    methodNotAllowed();
}
respond((new PublicBookingController(publicPractice()))->servicePrices());
