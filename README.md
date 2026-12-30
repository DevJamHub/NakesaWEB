# NAKESA — Digital Practice Management

Aplikasi web untuk mengelola **praktik mandiri tenaga kesehatan** di Indonesia: bidan, dokter umum, dokter gigi, dokter spesialis, perawat, fisioterapis, psikolog, ahli gizi, dan profesi kesehatan lain. Pemilik praktik bisa mencatat pasien, menerima booking online, menulis resep, memantau stok obat, dan mencatat keuangan langsung dari HP. Pasien membuat janji lewat link booking (tanpa login) atau lewat aplikasi **Nakesa Patient**.

NAKESA web dan aplikasi [Nakesa Patient](https://github.com/DevJamHub/NakesaMobile) memakai project Supabase yang sama. Booking dari aplikasi langsung masuk ke web, dan perubahan jadwal di web langsung sampai di HP pasien sebagai notifikasi.

**Masalah yang diselesaikan:** data pasien, janji temu, stok obat, dan keuangan praktik mandiri sering tersebar di buku dan chat. NAKESA menyatukannya di satu tempat.

| Beranda | Booking |
|---|---|
| ![Beranda: papan praktik, yang perlu ditangani, dan pasien hari ini](docs/tampilan/beranda.png) | ![Booking: daftar janji temu dan tombol konfirmasi](docs/tampilan/booking.png) |
| **Obat** | **Keuangan** |
| ![Obat: stok per batch dan peringatan kedaluwarsa](docs/tampilan/obat.png) | ![Keuangan: ringkasan bulan dan tren 6 bulan](docs/tampilan/keuangan.png) |

Halaman yang dibuka pasien: [link booking](docs/tampilan/link-booking.png).

Prinsip desainnya:

- **Bahasa Indonesia** sehari-hari yang sopan di seluruh aplikasi.
- **Mobile-first** dan **sederhana**: tombol besar, langkah sedikit, mudah dipakai orang yang tidak terbiasa dengan teknologi.
- **Berpusat di WhatsApp**: link booking dibagikan lewat WhatsApp, dan pasien dihubungi lewat link `wa.me`.
- **Warna**: NAKESA web memakai oranye bata, sedangkan aplikasi Nakesa Patient hijau, supaya keduanya mudah dibedakan. Semua warna web ada di `js/tailwind-setup.js` dan `css/index.css`.
- **Menyesuaikan profesi**: warna dan pilihan layanan mengikuti profesi pengguna (misalnya bidan: warna pink, layanan Periksa Kehamilan, KB, Imunisasi Anak).

## Fitur

| Menu | Fungsi |
|---|---|
| **Beranda** (dashboard) | Sapaan sesuai waktu, sakelar buka/tutup praktik, ringkasan dan pasien hari ini, grafik pemasukan 7 hari, hari libur nasional terdekat (API Hari Libur), dan link booking |
| **Booking** | Janji temu dari link booking, aplikasi Nakesa Patient, atau dicatat manual. Status: baru → dikonfirmasi → selesai, batal, atau ditolak dengan alasan. Jadwal bisa dipindah ke jam lain yang masih kosong, dan notifikasi bisa dikirim ke HP pasien |
| **Pasien** | Data pasien, pencarian, riwayat kunjungan, dan tombol hubungi lewat WhatsApp |
| **Resep** | Resep per pasien; saat diselesaikan, stok obat berkurang otomatis (kedaluwarsa paling awal dulu) |
| **Obat** | Database obat dengan stok per batch, golongan obat, riwayat stok, peringatan menipis/habis dan akan kedaluwarsa |
| **Keuangan** | Uang masuk & keluar per bulan, pencarian, rincian per kategori, grafik tren 6 bulan, dan Buku Kas (saldo berjalan) yang bisa dicetak / disimpan sebagai PDF atau diunduh sebagai CSV |
| **Praktik** | Data praktik dan nomor SIP, jam praktik per hari, tanggal libur, booking online, tampil atau tidaknya di aplikasi pasien, dan QR code link booking |
| **Layanan & Harga** | Layanan, harga, dan durasi yang tampil di link booking dan Profil Praktik |

**Halaman booking publik** (`html/book.html?p=<slug>`): pasien bisa membuat janji **tanpa login**. Mereka melihat nama praktik, profesi, alamat, jam praktik, dan layanan + harga, lalu mengisi nama, nomor WhatsApp, tanggal, jam (jam yang sudah lewat atau sudah dipesan dicoret), layanan, dan keluhan.

**Profil Praktik** (`php/praktik.php?p=<slug>`): halaman yang HTML-nya dibuat PHP di server (tugas Week 5–7).

**Alur akun:** Sambutan → Daftar / Masuk (email + kata sandi, atau Google) → Onboarding (nama → profesi → data praktik) → Dashboard. Lupa kata sandi dan konfirmasi email memakai tautan dari Supabase. Tersedia mode terang/gelap. Satu akun = satu praktik. Akun pasien ditolak di web ini dan diarahkan ke aplikasinya.

**Halaman publik lain:** `/layanan/` (kisaran harga layanan) dan `php/privasi.php` (kebijakan privasi untuk web dan aplikasi pasien).

## Arsitektur (MVC, Week 7)

```
VIEW        html/*.html        tampilan (HTML + Tailwind)
            js/pages/*.js      interaksi DOM, fetch ke API lewat js/api.js, lalu menggambar data
CONTROLLER  api/*.php          pintu masuk request: membaca method HTTP, ?view= / ?action=, dan body
            app/Controller/    alur & proses tiap fitur: AuthController, BookingController, PatientController, …
MODEL       app/Model/         data dan aturannya (OOP): Auth, Account, Table, Inventory, PrescriptionBook, …
            app/Supabase/      class turunannya yang menyimpan di Supabase: SupabaseAuth, SupabaseTable, …
            data/              data mode demo (file JSON per akun, tidak di-commit)
```

Controller tidak tahu data disimpan di mana. `SUPABASE_URL` terisi di `.env` → class di `app/Supabase/` yang dipakai. Kosong → **mode demo** dengan file JSON, tanpa internet.

Alurnya: `REQUEST → api/bookings.php → BookingController::today() → Model Table (bookings) → data
→ JSON → js/pages/bookings.js menggambar html/bookings.html`.

Halaman profil praktik publik (`php/praktik.php`) dibuat PHP di server dengan MVC sendiri:

```
php/praktik.php     front controller
php/Controller/     PracticeController: index(), show(), process()
php/Model/          PracticeModel (mengambil data) + Practice, Profession, Schedule (object praktik)
php/View/           practice-page.php (template HTML)
```

## Teknologi

- **Frontend:** HTML + CSS + JavaScript murni (ES modules), **tanpa framework dan tanpa build step**. Tampilan memakai Tailwind CSS dengan tema dan komponen bersama di `js/tailwind-setup.js`; halaman Beranda publik memakai `css/index.css`. Di laptop Tailwind dimuat dari Play CDN, di server produksi CSS-nya sudah disusun saat image Docker dibuat.
- **Backend:** PHP 8 tanpa library: API JSON di `api/*.php`, class Controller dan Model di `app/`.
- **Database dan login:** Supabase (Postgres, Auth) lewat REST API. Setiap permintaan membawa token pengguna yang sedang login, jadi Row Level Security yang menentukan baris mana yang boleh dibaca. Token disimpan di cookie HttpOnly. Server hanya memakai *publishable key*.
- **Notifikasi HP pasien:** dikirim database (trigger + `pg_net`) ke Expo Push Service.
- **API eksternal:** [API Hari Libur](https://github.com/guangrei/APIHariLibur_V2) untuk hari libur nasional di Beranda (tanpa login dan tanpa API key).
- **Zona waktu:** Asia/Jakarta (WIB).

## Menjalankan di lokal

```
php -S localhost:8000 router.php
```

Buka http://localhost:8000/. Live Server atau `python3 -m http.server` tidak bisa dipakai, karena tidak menjalankan PHP.
`router.php` menjaga folder `app/` dan `data/` supaya tidak bisa dibuka dari browser (di XAMPP tugas ini dikerjakan `.htaccess`).

Ada dua cara menyimpan data, dipilih dari file `.env` (salin dari `.env.example`):

| Mode | Isi `.env` | Data |
|---|---|---|
| Supabase | `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` terisi | database yang sama dengan aplikasi Nakesa Patient |
| Demo (Week 1–7) | tidak ada `.env`, atau `SUPABASE_URL` kosong | file JSON di `data/`, tanpa internet |

Di mode demo, data contoh di `app/data/contoh/` disalin ke `data/` saat pertama kali dibuka, jadi setelah clone aplikasi langsung berisi tanpa instalasi apa pun. Untuk kembali ke data awal, hapus folder `data/`.

Unit test (Node.js 22 atau lebih baru): `node --test "tests/**/*.test.mjs"`.

### Memasang di internet

Langkah lengkapnya (Supabase, Render, domain, email) ada di **[docs/deploy.md](docs/deploy.md)**.

### Akun demo

**Mode Supabase:** akun `siti@`, `andi@`, `rina@`, `budi@`, dan `dewi@nakesa.test`, ditambah 20 akun pasien untuk aplikasi HP. Kata sandinya ada di `supabase/akun-dummy.local.md` di laptop anggota tim, tidak di repo.

**Mode demo (JSON):** kata sandi semua akun `nakesa123`. Mulai dari `siti@nakesa.test`, karena datanya paling lengkap (pasien, booking, resep, stok obat, dan keuangan).

| Peran | Cara masuk |
|---|---|
| Pemilik praktik (tenaga kesehatan) | salah satu akun di bawah, lewat `html/login.html` |
| Pasien | tanpa akun, lewat link booking `html/book.html?p=praktik-bidan-sehati` |

NAKESA tidak punya peran admin terpisah: setiap pemilik praktik mengelola praktiknya sendiri.

| Email | Profesi | Praktik |
|---|---|---|
| siti@nakesa.test | Bidan | Praktik Bidan Sehati |
| andi@nakesa.test | Dokter Umum | Klinik Sehat Pratama |
| rina@nakesa.test | Dokter Gigi | Klinik Gigi Senyum Rina |
| budi@nakesa.test | Perawat | Rawat Luka & Home Care Budi |
| dewi@nakesa.test | Fisioterapis | Fisioterapi Dewi |
| maya@nakesa.test | Psikolog | Ruang Cerita Maya |

## Struktur folder

```
html/                 Satu file per halaman (index, welcome, login, signup, onboarding, dashboard, …, book)
js/                   Modul bersama: api, auth, db, shell (kerangka halaman), professions, format, validation, errors, ui,
                      theme, practice-utils, booking-slots, finance-trend, finance-report, roles, holidays, qr, …
js/pages/             Logika per halaman, nama file sama dengan halamannya
css/index.css         Gaya halaman Beranda publik
api/                  API JSON, satu file per jenis data (meneruskan request ke Controller)
app/Controller/       Controller API
app/Model/            Model: class data dan aturannya
app/Supabase/         Class turunan yang menyimpan data di Supabase
app/schema.php        Aturan kolom setiap tabel (pengganti CHECK di database)
app/data/contoh/      Data awal 6 akun demo
database/             database.sql: struktur tabel dan data awal akun demo dalam SQL standar (untuk diperiksa, tidak dibaca aplikasi)
php/                  Halaman PHP server-side: praktik.php (Profil Praktik, MVC) dan fitur.php (Fitur & Profesi)
layanan/              Halaman publik kisaran harga layanan
supabase/migrations/  Rancangan database: tabel, aturan akses (RLS), dan fungsi, dipakai web dan aplikasi pasien
supabase/seed/        Akun dummy untuk demo, dan skrip untuk menghapusnya
docker/, render.yaml  Pengaturan server produksi
docs/                 Panduan deploy (docs/deploy.md) dan rancangan sistem obat & resep (docs/sistem-obat.md)
tests/                Unit test (node --test) untuk modul di js/
laravel/              Project Laravel (Week 9 ke atas): CRUD Layanan + validasi + REST API /api/layanan dengan login JWT + upload gambar (MySQL XAMPP)
Weekly Task/          Slide tiap pertemuan, analisis tugas (Weekly Task.md), dan aturan kerja mingguan
.github/              Template issue/PR, workflow CI, dan skrip pengecekan
```

## Data

Nama tabel dan kolomnya sama di kedua mode. Di Supabase, Row Level Security membatasi baris ke pemiliknya. Di mode demo, setiap akun punya folder sendiri `data/akun-<id>/`, satu file JSON per tabel.

| Tabel | Isi |
|---|---|
| `users` | Akun (nama, email, profesi, hash kata sandi), di `data/users.json` |
| `practices` | Satu praktik per akun, dengan `booking_slug` untuk link booking publik |
| `patients` | Data pasien |
| `bookings` | Janji temu (`status`: baru/dikonfirmasi/selesai/batal/ditolak, `source`: online/manual) |
| `practice_hours` | Jam praktik (hari 0 = Minggu … 6 = Sabtu, bisa beberapa sesi per hari) |
| `practice_closures` | Tanggal libur praktik |
| `practice_services` | Layanan, harga, dan durasi |
| `medicines`, `medicine_batches` | Obat dan stok per batch (`Inventory::list()` menghitung status stok & kedaluwarsa) |
| `stock_movements` | Semua perubahan stok, tidak pernah dihapus |
| `prescriptions`, `prescription_items` | Resep dan obatnya |
| `transactions` | Keuangan (`kind`: masuk/keluar, `amount` dalam rupiah bulat) |
| `suppliers` | Supplier obat |
| `patient_profiles`, `patient_favorites` | Data akun pasien dan praktik favoritnya (hanya di Supabase, dipakai aplikasi) |
| `notifications`, `push_tokens` | Kabar untuk pasien dan nakes, dan alamat push HP-nya (hanya di Supabase) |

API untuk halaman booking (tanpa login): `api/public.php?slug=…` (profil praktik), `?view=slots&date=…` (jam yang masih bisa dipesan), dan `POST` untuk membuat booking.

## Alur kerja tim

Pekerjaan dicatat sebagai issue user story, dikerjakan di branch terpisah, lalu masuk ke `main` lewat pull request yang dicek CI dan di-review teman. Aturan lengkapnya (format issue, branch, commit, PR, CI, review, dan konvensi kode) ada di **[CONTRIBUTING.md](CONTRIBUTING.md)**.

Tugas mingguan dikerjakan **satu week per putaran**: selesaikan satu week, **wajib update `Weekly Task/Weekly Task.md`**, commit dan push **secara manual**, baru lanjut ke week berikutnya. Aturan dan status tiap week ada di **[Weekly Task/README.md](Weekly%20Task/README.md)**.

| Ingin melihat | Buka |
|---|---|
| Daftar user story | [Issue berlabel `feature`](https://github.com/DevJamHub/NakesaWEB/issues?q=is%3Aissue%20label%3Afeature) |
| Semua pekerjaan (fitur, bug, dokumentasi, test) | [Issues](https://github.com/DevJamHub/NakesaWEB/issues?q=is%3Aissue) |
| Pekerjaan per pertemuan | [Milestones](https://github.com/DevJamHub/NakesaWEB/milestones?state=all) `Week 1`, `Week 2`, … dan analisis per week di [`Weekly Task/`](Weekly%20Task/) |
| Papan kerja (Todo → In Progress → Review → Done) | [Nakesa Board](https://github.com/users/baybayyy26/projects/1) |
| Riwayat perubahan yang sudah masuk | [Pull request yang di-merge](https://github.com/DevJamHub/NakesaWEB/pulls?q=is%3Apr%20is%3Amerged) |

**Tim:** Sigit Novriyanto ([@DevJamHub](https://github.com/DevJamHub)) dan Aditiya Al Bayhaqy ([@baybayyy26](https://github.com/baybayyy26)).

## Video dan pameran

- Instagram: menyusul setelah videonya diunggah.
- Pameran karya: [gitkarya.rajatransform.com](https://gitkarya.rajatransform.com)

## Dokumentasi tugas

- [`Weekly Task/Weekly Task.md`](Weekly%20Task/Weekly%20Task.md): analisis tiap task dan cara mendemokannya (Week 1–14, dan pengembangan akhir untuk Week 15).
- [`Weekly Task/README.md`](Weekly%20Task/README.md): aturan kerja mingguan (satu week → commit manual → push) dan status tiap week.
- [`AGENTS.md`](AGENTS.md): aturan yang sama untuk AI agent (Claude Code, Codex, Copilot, Cursor), termasuk larangan commit/push otomatis.
