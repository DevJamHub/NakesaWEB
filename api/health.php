<?php
// Dipakai hosting (Render, UptimeRobot) untuk memeriksa apakah server hidup dan bisa menghubungi datanya.
//   GET → {"status": "ok", "storage": "supabase"}, atau kode 503 kalau Supabase tidak bisa dihubungi
require __DIR__ . '/../app/api.php';

if (supabase() === null) {
    respond(['status' => 'ok', 'storage' => 'json']);
}
$professions = supabase()->select('professions', [['select', 'key']], 1); // gagal → jawaban error dari app/api.php
respond(['status' => $professions ? 'ok' : 'kosong', 'storage' => 'supabase']);
