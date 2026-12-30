<?php
// Kebijakan privasi NAKESA (web) dan Nakesa Patient (aplikasi pasien). Link halaman ini juga dibutuhkan saat
// mendaftarkan aplikasi di Google Play dan saat mengatur layar persetujuan Google.
// Alamat email kontak diatur lewat CONTACT_EMAIL di file .env (lihat .env.example).
require __DIR__ . '/../app/env.php';
require __DIR__ . '/../app/config.php';
require __DIR__ . '/data.php';      // MONTHS
require __DIR__ . '/functions.php'; // e(), icon()

$updated = '25 Desember 2026';
$email = CONTACT_EMAIL;
$sections = [
    'Data yang kami simpan' => [
        'Akun tenaga kesehatan: nama, email, profesi, serta data praktik seperti nomor SIP, alamat, jadwal, layanan, dan harga.',
        'Akun pasien: nama, email, nomor HP, foto profil dan dokumen yang diunggah sendiri, praktik favorit, serta janji temu.',
        'Catatan praktik yang diisi tenaga kesehatan: data pasien, booking, resep, stok obat, dan keuangan.',
        'Token notifikasi HP, hanya kalau pasien mengizinkan notifikasi.',
    ],
    'Untuk apa data dipakai' => [
        'Menjalankan aplikasi: membuat janji, mengirim notifikasi, mencatat resep, stok, dan keuangan.',
        'Menampilkan profil praktik kepada pasien, kalau pemilik praktik memilih untuk ditampilkan.',
        'Kami tidak menjual data dan tidak memakainya untuk iklan.',
    ],
    'Siapa yang bisa melihat' => [
        'Data pasien, resep, obat, dan keuangan sebuah praktik hanya bisa dibuka oleh praktik itu.',
        'Praktik yang dipilih pasien menerima nama, nomor HP, layanan, jam, dan catatan yang ditulis pasien di janji temunya.',
        'Dokumen yang diunggah pasien hanya bisa dibuka oleh pasien itu sendiri.',
        'Pengunjung lain hanya melihat profil praktik yang ditampilkan: nama, nomor SIP, alamat, jadwal, layanan, dan harga.',
    ],
    'Lokasi, kamera, dan berkas di HP' => [
        'Lokasi dipakai untuk mengurutkan praktik terdekat. Perhitungannya dilakukan di HP dan lokasi Anda tidak dikirim ke server kami.',
        'Kamera, galeri, dan berkas hanya dibuka saat Anda memilih foto profil atau mengunggah dokumen.',
        'Sidik jari atau wajah untuk membuka kunci aplikasi diperiksa oleh HP Anda. Kami tidak menerimanya.',
    ],
    'Penyimpanan dan pihak ketiga' => [
        'Data disimpan di Supabase (server Mumbai, India) dengan koneksi terenkripsi dan aturan akses per akun.',
        'Notifikasi dikirim lewat Expo, Google (Android), dan Apple (iPhone). Masuk dengan Google memakai layanan Google.',
        'Tombol WhatsApp dan peta membuka aplikasi lain, yang punya kebijakan privasinya sendiri.',
    ],
];
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#faf9f5">
  <title>Kebijakan privasi — NAKESA</title>
  <link rel="icon" href="../img/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="../img/apple-touch-icon.png">
  <meta name="description" content="Data apa yang disimpan NAKESA dan Nakesa Patient, untuk apa, siapa yang bisa melihatnya, dan cara menghapus akun.">
  <script src="../js/theme.js"></script>
  <link rel="stylesheet" href="../css/index.css">
  <style>
    .privasi { max-width: 760px; padding: 56px 0 80px; }
    .privasi h1 { font-weight: 800; font-size: clamp(2rem, 4.4vw, 2.9rem); line-height: 1.1; letter-spacing: -0.03em; }
    .privasi h2 { margin: 44px 0 10px; font-size: 1.3rem; letter-spacing: -0.015em; }
    .privasi ul, .privasi ol { margin: 0; padding-left: 1.25em; }
    .privasi li { padding: 5px 0; }
    .privasi li::marker { color: var(--accent-ink); }
    .privasi a { color: var(--accent-ink); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
    .privasi .lead { margin-bottom: 6px; }
    .privasi .muted { color: var(--muted); font-size: 0.95rem; }
  </style>
</head>
<body>
  <header class="site-header">
    <div class="container nav-wrapper">
      <a class="brand" href="../html/index.html" aria-label="NAKESA, ke Beranda"><span class="brand-mark"><?= icon('plus') ?></span> <span>NAKESA</span></a>
      <button type="button" class="icon-button theme-toggle" data-theme-toggle aria-label="Ganti tema terang atau gelap"></button>
    </div>
  </header>

  <main class="container privasi">
    <h1>Kebijakan privasi</h1>
    <p class="lead">Berlaku untuk NAKESA (web tenaga kesehatan) dan Nakesa Patient (aplikasi pasien).</p>
    <p class="muted">Terakhir diperbarui <?= $updated ?>.</p>

<?php foreach ($sections as $title => $points): ?>
    <section>
      <h2><?= e($title) ?></h2>
      <ul>
<?php foreach ($points as $point): ?>
        <li><?= e($point) ?></li>
<?php endforeach; ?>
      </ul>
    </section>
<?php endforeach; ?>

    <section id="hapus-akun">
      <h2>Menghapus akun dan data</h2>
      <ol>
        <li><strong>Pasien:</strong> buka Nakesa Patient, pilih Profil, lalu Hapus akun. Akun, dokumen, foto, favorit, dan notifikasi langsung dihapus, dan janji yang masih aktif dibatalkan. Catatan kunjungan yang sudah dibuat praktik tetap disimpan oleh praktik itu sebagai arsip mereka.</li>
        <li><strong>Tenaga kesehatan:</strong> hubungi kami dari email yang terdaftar. Unduh dulu buku kas dan data yang masih Anda perlukan, karena data yang sudah dihapus tidak bisa dikembalikan.</li>
      </ol>
    </section>

    <section>
      <h2>Kontak</h2>
<?php if ($email !== ''): ?>
      <p>Pertanyaan, koreksi data, atau permintaan hapus akun: <a href="mailto:<?= e($email) ?>"><?= e($email) ?></a>.</p>
<?php else: ?>
      <p>Pertanyaan, koreksi data, atau permintaan hapus akun: hubungi pengelola aplikasi lewat praktik Anda.</p>
<?php endif; ?>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container footer-content">
      <p style="margin:0">© <?= date('Y') ?> NAKESA</p>
      <nav class="footer-links" aria-label="Link footer"><a href="../html/index.html">Beranda</a><a href="../layanan/">Layanan &amp; harga</a><a href="../html/login.html">Masuk</a></nav>
    </div>
  </footer>
</body>
</html>
