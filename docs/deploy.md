# Panduan memasang NAKESA di internet

NAKESA web dan aplikasi pasien (NakesaPatient) memakai **satu project Supabase** (`fmmudgdkyihbyxntutit`). Langkah 1 berlaku untuk keduanya, jadi cukup dikerjakan sekali. Panduan khusus aplikasi HP ada di `docs/RILIS.md` di repo NakesaPatient.

## 1. Supabase

### Alamat yang boleh dibuka dari email dan Google

Authentication > URL Configuration.

- **Site URL:** alamat website, misalnya `https://nakesa.onrender.com`
- **Redirect URLs:**

| Alamat | Untuk |
|---|---|
| `https://<alamat website>/html/callback.html` | konfirmasi email dan masuk dengan Google |
| `https://<alamat website>/html/reset-password.html` | kata sandi baru |
| `http://localhost:8000/**` dan `http://localhost:3000/**` | laptop, selama pengembangan |
| `nakesapatient://**` | aplikasi pasien |

Alamat yang tidak terdaftar ditolak Supabase, dan pengguna dikembalikan ke Site URL.

### Email

Email bawaan Supabase hanya dikirim ke anggota tim project dan dibatasi beberapa email per jam. **Sebelum dibuka untuk umum, pasang SMTP sendiri** di Authentication > Emails > SMTP Settings (misalnya Resend atau Brevo dengan domain sendiri). Tanpa ini pendaftar baru tidak menerima email konfirmasi.

### Masuk dengan Google

1. Google Cloud Console > APIs & Services > Credentials, buat OAuth client jenis *Web application*.
2. Authorized redirect URI: `https://fmmudgdkyihbyxntutit.supabase.co/auth/v1/callback`
3. Isi Client ID dan Client Secret di Supabase > Authentication > Sign In / Providers > Google.
4. Di OAuth consent screen, isi link kebijakan privasi `https://<alamat website>/php/privasi.php`, lalu *Publish app*. Selama masih *Testing*, hanya email yang didaftarkan yang bisa masuk.

Kalau belum dipakai, sembunyikan tombolnya dengan `LOGIN_GOOGLE=false`.

### Keamanan akun

Authentication > Sign In / Providers > Email: nyalakan *Leaked password protection* kalau paket Supabase-nya mendukung, dan biarkan *Confirm email* menyala.

### Database

Semua migrasi di `supabase/migrations/` sudah dijalankan di project ini (terakhir 25 Desember 2026). Nomor versi yang tercatat di Supabase tidak sama dengan nama file, karena sebagian dijalankan lewat SQL Editor. **Jangan menjalankan `supabase db push` ke project ini**, karena migrasi yang sama akan dicoba lagi. Untuk perubahan berikutnya: buat file migrasi baru, lalu jalankan isinya sekali di SQL Editor.

Untuk project Supabase baru yang masih kosong, jalankan semua file berurutan dari nama yang paling kecil.

## 2. Website di Render (paling mudah)

Repo ini sudah berisi `Dockerfile` dan `render.yaml`.

1. Masuk ke https://render.com dengan akun GitHub.
2. New > Blueprint, pilih repo `DevJamHub/Nakesa`.
3. Isi dua nilai yang diminta:
   - `SUPABASE_PUBLISHABLE_KEY`: kunci `sb_publishable_…` dari Supabase > Project Settings > API Keys. **Jangan pernah mengisi secret key.**
   - `CONTACT_EMAIL`: email yang tampil di halaman Kebijakan Privasi.
4. Tunggu build selesai, lalu buka `https://<alamat>/api/health.php`. Jawabannya harus `{"status":"ok","storage":"supabase"}`.
5. Kembali ke langkah 1, isi Site URL dan Redirect URLs dengan alamat ini.

Render memasang ulang otomatis setiap kali `main` berubah dan semua pengecekan GitHub hijau. Paket gratis mematikan server setelah beberapa menit tidak dibuka, jadi pembukaan pertama bisa butuh waktu sampai satu menit.

Yang dilakukan image Docker: CSS Tailwind disusun menjadi satu file, header keamanan dan Content Security Policy dipasang, dan file tugas (slide, Laravel, data demo, migrasi) tidak ikut.

## 3. Domain sendiri

Render > Settings > Custom Domains, tambahkan domainnya, lalu buat record DNS yang diminta. Setelah aktif, isi environment `APP_URL` dengan alamat baru (tanpa garis miring di akhir) dan perbarui Site URL serta Redirect URLs di Supabase.

## 4. Server lain (hosting PHP biasa)

Syarat: PHP 8.1 atau lebih baru dengan ekstensi cURL, Apache dengan `mod_rewrite` dan `mod_headers`, dan HTTPS.

1. Salin isi repo, **kecuali** `.git`, `Weekly Task`, `laravel`, `supabase`, `docs`, `tests`, `docker`, dan `data`.
2. Salin `.env.example` menjadi `.env`, isi, dan ubah `APP_ENV=production`.
3. Ganti `http://localhost:3000` dengan alamat website di `html/index.html`, `layanan/index.html`, `robots.txt`, dan `sitemap.xml`.
4. Susun CSS supaya halaman tidak bergantung pada Tailwind Play CDN: jalankan perintah di tahap pertama `Dockerfile` pada salinan itu, lalu unggah hasilnya.

`.htaccess` sudah menutup folder kode dan file rahasia. Setelah dipasang, pastikan `https://<alamat>/.env` dan `https://<alamat>/app/config.php` menjawab 404.

## 5. Bersihkan data contoh

Akun `@nakesa.test` dibuat oleh `supabase/seed/akun_dummy.sql` untuk demo. Praktiknya ikut tampil di pencarian aplikasi pasien. Sebelum dipakai orang sungguhan, jalankan `supabase/seed/hapus_akun_dummy.sql` di SQL Editor. Akun lain tidak disentuh.

## Pemeriksaan terakhir

- [ ] `api/health.php` menjawab `ok`
- [ ] Daftar akun baru dengan email di luar tim, konfirmasi, dan masuk
- [ ] Lupa kata sandi sampai kata sandinya berganti
- [ ] Buat praktik, bagikan link booking, dan buat booking dari HP lain tanpa login
- [ ] Buat janji dari aplikasi pasien, konfirmasi di web, dan pastikan notifikasinya sampai di HP
- [ ] Baca ulang halaman Kebijakan Privasi dan isi email kontaknya
- [ ] Data `@nakesa.test` sudah dihapus
