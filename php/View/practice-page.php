<?php
// VIEW halaman profil praktik (Week 7): hanya menampilkan data yang dikirim PracticeController
// ($practice, $profession, $schedule, $services, $isSample, $error, $today, …). Tidak membaca file atau database.
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#faf9f5">
  <title><?= e($pageTitle) ?></title>
  <link rel="icon" href="../img/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="../img/apple-touch-icon.png">
  <meta name="description" content="<?= e($pageDescription) ?>">
  <meta property="og:type" content="website">
  <meta property="og:title" content="<?= e($pageTitle) ?>">
  <meta property="og:description" content="<?= e($pageDescription) ?>">
  <script src="../js/theme.js"></script> <!-- light/dark before the page is drawn -->
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <script src="../js/tailwind-setup.js"></script> <!-- shared Tailwind config + components -->
</head>
<body>
  <button type="button" class="icon-btn theme-toggle theme-fab" data-theme-toggle></button>

  <main class="public">
<?php if ($error): ?>
    <section class="card empty-state">
      <p class="empty-icon"><?= icon($error['icon']) ?></p>
      <p><?= e($error['message']) ?></p>
<?php if ($error['retry']): ?>
      <a class="btn btn-ghost" href=""><?= icon('refresh-cw') ?> Coba lagi</a>
<?php endif; ?>
    </section>
<?php else: ?>
<?php if ($isSample): ?>
    <p class="rounded-lg bg-blue-soft px-4 py-2.5 text-sm font-medium text-blue" role="note">
      Ini <strong>contoh tampilan</strong>. Profil praktik asli dibuka lewat <code>praktik.php?p=</code> + kode link booking.
    </p>
<?php endif; ?>

    <!-- Papan praktik: dari method object Practice -->
    <section class="papan" aria-labelledby="practice-name">
      <h1 class="papan-name" id="practice-name"><?= e($practice->getName()) ?></h1>
      <p class="papan-line mt-2"><?= e($practice->getSubtitle()) ?></p>
<?php if ($practice->getSipNumber()): ?>
      <p class="papan-sip mt-1">SIP <?= e($practice->getSipNumber()) ?></p>
<?php endif; ?>
      <hr class="papan-rule">
<?php if ($practice->getAddress()): ?>
      <p class="papan-line"><?= e($practice->getAddress()) ?></p>
<?php endif; ?>
      <div class="mt-3.5 flex flex-wrap items-center gap-2.5">
        <span class="open-pill<?= $practice->isOpen() ? ' is-open' : '' ?>"><span class="live-dot" aria-hidden="true"></span><?= $practice->getOpenLabel() ?></span>
<?php if ($todayClosed): ?>
        <span class="papan-line">Hari ini libur</span>
<?php elseif (!$schedule->isEmpty()): ?>
        <span class="papan-line"><?= e($schedule->getTodaySummary($today)) ?></span>
<?php endif; ?>
      </div>
    </section>

    <div class="grid gap-2.5 sm:grid-cols-2">
<?php if (!$practice->isBookingEnabled()): ?>
      <p class="rounded-lg bg-yellow-soft px-3.5 py-2.5 text-[15px] font-medium text-yellow sm:col-span-2">Booking online sedang ditutup. Silakan hubungi praktik langsung.</p>
<?php elseif ($practice->getBookingUrl()): ?>
      <a class="btn btn-primary btn-big" href="<?= e($practice->getBookingUrl()) ?>"><?= icon('calendar-plus') ?> Buat janji</a>
<?php else: ?>
      <span class="btn btn-primary btn-big pointer-events-none opacity-60" aria-disabled="true"><?= icon('calendar-plus') ?> Buat janji</span>
<?php endif; ?>
<?php if ($practice->getChatUrl()): ?>
      <a class="btn btn-wa btn-big" href="<?= e($practice->getChatUrl()) ?>" target="_blank" rel="noopener"><?= icon('message-circle') ?> Tanya lewat WhatsApp</a>
<?php endif; ?>
    </div>

    <!-- Layanan: setiap baris dibuat PHP dari method getServices() (bukan ditulis manual) -->
    <section aria-labelledby="services-title">
      <h2 class="mb-2 mt-2" id="services-title">Layanan dan biaya</h2>
      <ul class="list m-0 list-none p-0">
<?php foreach ($services as $service): ?>
        <li class="item !flex items-baseline justify-between gap-4">
          <span class="min-w-0">
            <span class="block font-semibold text-ink"><?= e($service['name']) ?></span>
<?php if ($service['duration'] !== ''): ?>
            <span class="block text-sm text-muted">Sekitar <?= e($service['duration']) ?></span>
<?php endif; ?>
          </span>
<?php if ($service['price'] !== ''): ?>
          <span class="shrink-0 font-semibold text-ink"><?= e($service['price']) ?></span>
<?php endif; ?>
        </li>
<?php endforeach; ?>
      </ul>
    </section>

    <!-- Jadwal mingguan: dari method object Schedule -->
    <section class="card" aria-labelledby="hours-title">
      <h2 class="mb-2" id="hours-title">Jadwal praktik</h2>
<?php if ($schedule->isEmpty()): ?>
      <p class="text-muted">Jadwal praktik belum diatur. Tanyakan langsung ke praktik.</p>
<?php else: ?>
      <table class="hours">
        <tbody>
<?php foreach (WEEK_ORDER as $day): ?>
          <tr<?= $day === $today ? ' class="is-today"' : '' ?>>
            <td><?= DAYS[$day] ?><?= $day === $today ? ' <span class="badge badge-gray ml-1">Hari ini</span>' : '' ?></td>
            <td><?= $schedule->isOpenOn($day) ? implode('<br>', $schedule->getSessions($day)) : '<span class="text-muted">Tutup</span>' ?></td>
          </tr>
<?php endforeach; ?>
        </tbody>
      </table>
<?php endif; ?>
<?php if ($practice->getClosureLabels()): ?>
      <p class="mt-3 rounded-lg bg-yellow-soft px-3.5 py-2.5 text-sm font-medium text-yellow">Libur: <?= e(implode(', ', $practice->getClosureLabels())) ?>.</p>
<?php endif; ?>
    </section>
<?php endif; ?>

    <p class="text-center text-sm text-muted">
      Data per <?= $generatedAt ?>.<br>
      Dibuat dengan <a class="font-semibold" href="../html/index.html">NAKESA</a>. <a href="privasi.php">Kebijakan privasi</a>
    </p>
  </main>
</body>
</html>
