-- Akun dummy untuk demo dan pengujian: 5 tenaga kesehatan dan 20 pasien, lengkap dengan datanya.
--
-- Cara menjalankan: Supabase → SQL Editor → tempel isi file ini → ganti kata sandi di bawah → Run.
-- Aman dijalankan berulang kali: akun dummy lama dihapus dulu, lalu dibuat baru dengan tanggal yang
-- mengikuti hari ini. Yang disentuh HANYA akun berakhiran @nakesa.test.
-- Menghapusnya lagi sebelum peluncuran: jalankan hapus_akun_dummy.sql.
--
--   Nakes   siti@ andi@ rina@ budi@ dewi@nakesa.test        → masuk lewat web NAKESA
--   Pasien  pasien01@nakesa.test … pasien20@nakesa.test     → masuk lewat aplikasi Nakesa Patient
--
-- Semua nama, alamat, nomor HP (0800-0000-…), dan nomor SIP di sini fiktif. Domain .test tidak bisa menerima
-- email, jadi jangan memakai "Lupa kata sandi" untuk akun-akun ini.

begin;

-- Kata sandi untuk SEMUA akun dummy. Jangan di-commit setelah diganti: repo ini publik.
select set_config('nakesa.sandi_dummy', 'GANTI-KATA-SANDI', true);

do $seed$
declare
  c_today    constant date := (now() at time zone 'Asia/Jakarta')::date;
  c_password constant text := current_setting('nakesa.sandi_dummy');
  v_hash     text;
  v_owner    uuid;
  v_uid      uuid;
  v_practice uuid;
  v_medicine uuid;
  v_supplier uuid;
  v_booking  uuid;
  v_patient  uuid;
  v_rx       uuid;
  v_date     date;
  v_time     time;
  v_service  record;
  v_status   text;
  v_rec      record;
  v_item     record;
  v_day      integer;
  v_n        integer;
  v_seed     integer;

  -- email | nama | profesi | praktik | alamat | kota | lat | long | telepon | SIP | slug | tentang | jadwal (hari:buka-tutup)
  c_nakes constant text[][] := array[
    ['siti', 'Siti Aminah', 'bidan', 'Praktik Bidan Sehati', 'Jl. Contoh Melati No. 12, Lowokwaru', 'Malang', '-7.942500', '112.619000', '0800-0000-0001', 'CONTOH/0001/SIPB/2026', 'praktik-bidan-sehati',
     'Praktik bidan mandiri untuk ibu dan anak: periksa kehamilan, KB, nifas, dan imunisasi. Ruang tunggu ramah anak. (Data contoh)',
     '1:08:00-12:00,1:16:00-20:00,2:08:00-12:00,3:08:00-12:00,3:16:00-20:00,4:08:00-12:00,4:16:00-20:00,5:08:00-11:00,5:13:00-17:00,6:08:00-14:00,0:08:00-12:00'],
    ['andi', 'Andi Pratama', 'dokter_umum', 'Klinik Sehat Pratama', 'Jl. Contoh Kenanga No. 7, Blimbing', 'Malang', '-7.944000', '112.648000', '0800-0000-0002', 'CONTOH/0002/SIPD/2026', 'klinik-sehat-pratama',
     'Dokter umum untuk keluhan sehari-hari, cek kesehatan, dan surat keterangan sehat. Buka sampai malam di hari kerja. (Data contoh)',
     '1:09:00-12:00,1:17:00-21:00,2:09:00-12:00,2:17:00-21:00,3:09:00-12:00,3:17:00-21:00,4:09:00-12:00,4:17:00-21:00,5:14:00-20:00,6:09:00-15:00'],
    ['rina', 'Rina Kartika', 'dokter_gigi', 'Klinik Gigi Senyum Rina', 'Jl. Contoh Kawi No. 45, Klojen', 'Malang', '-7.977000', '112.622000', '0800-0000-0003', 'CONTOH/0003/SIPDG/2026', 'klinik-gigi-senyum-rina',
     'Perawatan gigi untuk dewasa dan anak: periksa, tambal, cabut, dan pembersihan karang gigi. (Data contoh)',
     '1:09:00-15:00,2:13:00-19:00,3:09:00-15:00,4:13:00-19:00,5:13:00-18:00,6:09:00-14:00'],
    ['budi', 'Budi Santoso', 'perawat', 'Rawat Luka & Home Care Budi', 'Jl. Contoh Diponegoro No. 5', 'Batu', '-7.872000', '112.526000', '0800-0000-0004', 'CONTOH/0004/SIPP/2026', 'rawat-luka-home-care-budi',
     'Perawatan luka modern, cek tensi dan gula darah, serta kunjungan ke rumah untuk pasien pascaoperasi dan lansia. (Data contoh)',
     '1:07:00-17:00,2:07:00-17:00,3:07:00-17:00,4:07:00-17:00,5:07:00-17:00,6:07:00-13:00,0:08:00-11:00'],
    ['dewi', 'Dewi Lestari', 'fisioterapis', 'Fisioterapi Dewi', 'Jl. Contoh Darmo No. 8, Wonokromo', 'Surabaya', '-7.290000', '112.739000', '0800-0000-0005', 'CONTOH/0005/SIPF/2026', 'fisioterapi-dewi',
     'Terapi nyeri punggung, leher, dan lutut, pemulihan cedera olahraga, serta latihan setelah stroke. (Data contoh)',
     '1:13:00-19:00,2:13:00-19:00,3:08:00-14:00,4:13:00-19:00,5:13:00-19:00,6:08:00-14:00']];

  -- slug | layanan | keterangan | harga (kosong = tanya praktik) | menit
  c_layanan constant text[][] := array[
    ['siti', 'Periksa Kehamilan', 'Tensi, berat badan, tinggi fundus, dan detak jantung janin.', '75000', '30'],
    ['siti', 'Imunisasi Anak', 'Bawa buku KIA. Jadwal mengikuti umur anak.', '60000', '20'],
    ['siti', 'KB', 'Konsultasi dan suntik KB.', '50000', '20'],
    ['siti', 'Periksa Bayi & Balita', null, '50000', '20'],
    ['siti', 'Nifas', 'Kontrol ibu dan bayi setelah melahirkan.', '75000', '30'],
    ['andi', 'Konsultasi Umum', 'Pemeriksaan keluhan dan resep bila diperlukan.', '100000', '20'],
    ['andi', 'Cek Kesehatan', 'Tensi, gula darah, kolesterol, dan asam urat.', '150000', '30'],
    ['andi', 'Surat Keterangan Sehat', 'Bawa KTP.', '75000', '15'],
    ['andi', 'Rawat Luka', null, '80000', '20'],
    ['rina', 'Periksa Gigi', 'Pemeriksaan gigi dan rencana perawatan.', '100000', '30'],
    ['rina', 'Tambal Gigi', 'Harga per gigi.', '250000', '45'],
    ['rina', 'Cabut Gigi', null, '300000', '30'],
    ['rina', 'Scaling', 'Pembersihan karang gigi atas dan bawah.', '350000', '45'],
    ['budi', 'Rawat Luka', 'Luka operasi, luka diabetes, dan luka bakar ringan.', '75000', '30'],
    ['budi', 'Cek Tensi & Gula Darah', null, '30000', '10'],
    ['budi', 'Home Care', 'Kunjungan ke rumah di Batu dan sekitarnya.', '150000', '60'],
    ['budi', 'Suntik / Injeksi', 'Harus dengan resep dokter.', '40000', '10'],
    ['dewi', 'Terapi', 'Satu sesi terapi manual dan latihan.', '150000', '60'],
    ['dewi', 'Konsultasi', 'Pemeriksaan awal dan rencana terapi.', '75000', '30'],
    ['dewi', 'Home Visit', 'Tanya dulu jarak ke lokasi Anda.', null, '90']];

  -- slug | obat | kategori | bentuk | kekuatan | satuan | golongan | stok minimum | harga beli | harga jual | batch: nomor/jumlah/kedaluwarsa (hari dari sekarang)
  c_obat constant text[][] := array[
    ['siti', 'Tablet tambah darah (Fe + asam folat)', 'Kehamilan', 'Tablet salut', null, 'tablet', null, '30', '700', '1000', 'FE26A/90/300'],
    ['siti', 'Asam folat', 'Kehamilan', 'Tablet', '400 mcg', 'tablet', null, '30', '300', '500', 'AF26B/24/210'],
    ['siti', 'Suntik KB 3 bulan (DMPA)', 'Kontrasepsi', 'Injeksi suspensi', '150 mg/mL', 'vial', 'keras', '10', '18000', '30000', 'DM26C/16/75'],
    ['siti', 'Paracetamol', 'Analgesik/Antipiretik', 'Tablet', '500 mg', 'tablet', 'bebas', '20', '250', '500', 'PC25D/12/-6;PC26E/80/420'],
    ['siti', 'Vitamin A (kapsul merah)', 'Nifas', 'Kapsul lunak', '200.000 IU', 'kapsul', null, '10', '1200', '2000', ''],
    ['andi', 'Paracetamol', 'Analgesik/Antipiretik', 'Tablet', '500 mg', 'tablet', 'bebas', '50', '250', '500', 'PC26F/200/500'],
    ['andi', 'Amoxicillin', 'Antibiotik', 'Kapsul', '500 mg', 'kapsul', 'keras', '40', '600', '1000', 'AM26G/60/45;AM26H/100/400'],
    ['andi', 'Antasida (Al(OH)3 + Mg(OH)2)', 'Obat Simptomatik', 'Tablet kunyah', null, 'tablet', 'bebas', '20', '300', '600', 'AN26I/14/360'],
    ['andi', 'CTM (klorfeniramin maleat)', 'Obat Simptomatik', 'Tablet', '4 mg', 'tablet', 'bebas_terbatas', '30', '150', '300', 'CT26J/120/380'],
    ['andi', 'Oralit', 'Obat Simptomatik', 'Serbuk (sachet)', 'Untuk 200 mL larutan', 'sachet', 'bebas', '10', '800', '1500', 'OR26K/25/250'],
    ['andi', 'Vitamin B kompleks', 'Vitamin & Mineral', 'Tablet', null, 'tablet', null, '20', '200', '400', 'VB26L/100/600'],
    ['rina', 'Asam mefenamat', 'Analgesik/Antipiretik', 'Kaplet', '500 mg', 'kaplet', 'keras', '30', '400', '800', 'MF26M/70/340'],
    ['rina', 'Amoxicillin', 'Antibiotik', 'Kapsul', '500 mg', 'kapsul', 'keras', '30', '600', '1000', 'AM26N/28/290'],
    ['rina', 'Lidokain', 'Obat Lainnya', 'Injeksi (ampul)', '2%', 'ampul', 'keras', '10', '4500', '9000', 'LD26O/22/60'],
    ['budi', 'NaCl 0,9%', 'Cairan/Infus', 'Cairan infus', '500 mL', 'botol', 'keras', '10', '9000', '15000', 'NC26P/24/500'],
    ['budi', 'Povidone iodine 10%', 'Obat Lainnya', 'Larutan', '60 mL', 'botol', 'bebas_terbatas', '8', '9500', '15000', 'PI26Q/6/450'],
    ['budi', 'Kasa steril', 'Obat Lainnya', 'Alat', '16 x 16 cm', 'box', 'alkes', '10', '7000', '12000', 'KS26R/40/900'],
    ['dewi', 'Krim kapsaikin', 'Obat Lainnya', 'Krim', '30 g', 'tube', 'bebas_terbatas', '5', '22000', '35000', 'KK26S/9/320']];

  -- nama | jenis kelamin | tanggal lahir | alamat | kota
  c_pasien constant text[][] := array[
    ['Ani Wulandari', 'P', '1996-04-12', 'Jl. Contoh Anggrek No. 3', 'Malang'],
    ['Rudi Hartono', 'L', '1988-09-30', 'Jl. Contoh Bougenville No. 21', 'Malang'],
    ['Lina Marlina', 'P', '1992-01-17', 'Jl. Contoh Cempaka No. 8', 'Malang'],
    ['Joko Susilo', 'L', '1979-06-05', 'Jl. Contoh Dahlia No. 14', 'Batu'],
    ['Putri Ayu Ningtyas', 'P', '2001-11-23', 'Jl. Contoh Edelweis No. 2', 'Malang'],
    ['Dian Permata', 'P', '1994-07-09', 'Jl. Contoh Flamboyan No. 17', 'Malang'],
    ['Agus Salim', 'L', '1985-03-28', 'Jl. Contoh Gardenia No. 5', 'Batu'],
    ['Maya Anggraini', 'P', '1998-12-02', 'Jl. Contoh Heliconia No. 11', 'Malang'],
    ['Bayu Saputra', 'L', '2000-05-19', 'Jl. Contoh Iris No. 9', 'Surabaya'],
    ['Sri Handayani', 'P', '1967-08-14', 'Jl. Contoh Jasmin No. 30', 'Surabaya'],
    ['Fajar Nugroho', 'L', '1991-02-25', 'Jl. Contoh Kamboja No. 6', 'Malang'],
    ['Nur Aisyah', 'P', '1999-10-08', 'Jl. Contoh Lavender No. 19', 'Malang'],
    ['Hendra Gunawan', 'L', '1974-12-21', 'Jl. Contoh Mawar No. 27', 'Surabaya'],
    ['Wahyu Kurniawan', 'L', '1995-09-03', 'Jl. Contoh Nusa Indah No. 1', 'Batu'],
    ['Ratna Sari', 'P', '1983-04-30', 'Jl. Contoh Teratai No. 12', 'Malang'],
    ['Teguh Prasetyo', 'L', '1970-07-16', 'Jl. Contoh Seruni No. 4', 'Batu'],
    ['Yuni Astuti', 'P', '1997-06-27', 'Jl. Contoh Tulip No. 23', 'Malang'],
    ['Arif Rahman', 'L', '1990-11-11', 'Jl. Contoh Wijaya No. 15', 'Surabaya'],
    ['Citra Maharani', 'P', '2002-03-06', 'Jl. Contoh Yasmin No. 10', 'Malang'],
    ['Slamet Riyadi', 'L', '1959-01-29', 'Jl. Contoh Zinnia No. 18', 'Malang']];

  -- Pasien yang datang langsung, tiga orang per praktik.
  c_langsung constant text[][] := array[
    ['Kinanti Putri', 'P', '2024-03-05'], ['Arka Wibowo', 'L', '2025-08-14'], ['Nayla Rohmah', 'P', '2025-01-20'],
    ['Pak Darmo', 'L', '1948-10-10'], ['Lestari Dewanti', 'P', '1987-03-21'], ['Bagas Pratomo', 'L', '1996-12-12'],
    ['Wulan Safitri', 'P', '1993-09-19'], ['Suparman', 'L', '1964-04-04'], ['Intan Puspita', 'P', '2000-02-20'],
    ['Heru Cahyono', 'L', '1977-07-07'], ['Mira Oktaviani', 'P', '1989-10-31'], ['Galih Ramadhan', 'L', '1994-01-15'],
    ['Endang Lestari', 'P', '1969-11-02'], ['Yoga Pradana', 'L', '1999-06-18'], ['Tuti Alawiyah', 'P', '1985-05-27']];

  c_keluhan constant text[] := array['Kontrol rutin', 'Pertama kali datang', null, 'Mohon dijelaskan biayanya dulu', null, 'Datang bersama keluarga'];
  c_alasan  constant text[] := array['Praktik tutup lebih awal hari itu. Silakan pilih tanggal lain.', 'Alat sedang diperbaiki. Silakan pilih minggu depan.', 'Jadwal hari itu sudah penuh. Silakan pilih jam pagi.'];
  v_for      text;    -- nama yang diperiksa, kalau bukan pemilik akun (anak / cucu)
  v_child    boolean;
begin
  if c_password = 'GANTI-KATA-SANDI' or char_length(c_password) < 8 then
    raise exception 'Ganti dulu kata sandi akun dummy di bagian atas file (minimal 8 karakter).';
  end if;
  v_hash := extensions.crypt(c_password, extensions.gen_salt('bf', 10));

  -- Hapus akun dummy lama. Semua data miliknya ikut terhapus (on delete cascade).
  delete from auth.users where email like '%@nakesa.test';

  -- ---------------------------------------------------------------------------
  -- Akun: nakes dan pasien
  -- ---------------------------------------------------------------------------
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', a.id, 'authenticated', 'authenticated', a.email, v_hash, a.dibuat, '', '', '', '',
         '{"provider": "email", "providers": ["email"]}'::jsonb, a.meta, a.dibuat, a.dibuat
  from (
    select ('da7a0000-0000-4000-a000-' || lpad(i::text, 12, '0'))::uuid as id, c_nakes[i][1] || '@nakesa.test' as email,
           jsonb_build_object('full_name', c_nakes[i][2]) as meta, now() - make_interval(days => 70 - i * 3) as dibuat
    from generate_series(1, array_length(c_nakes, 1)) i
    union all
    select ('da7a0000-0000-4000-b000-' || lpad(i::text, 12, '0'))::uuid, 'pasien' || lpad(i::text, 2, '0') || '@nakesa.test',
           jsonb_build_object('full_name', c_pasien[i][1], 'app', 'nakesa_patient', 'phone', '0800-0000-' || lpad((1000 + i)::text, 4, '0')),
           now() - make_interval(days => 45 - i)
    from generate_series(1, array_length(c_pasien, 1)) i
  ) a;

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true, 'phone_verified', false),
         'email', u.created_at, u.created_at, u.created_at
  from auth.users u where u.email like '%@nakesa.test';

  update public.profiles p set created_at = u.created_at from auth.users u where u.id = p.id and u.email like '%@nakesa.test';

  for v_n in 1 .. array_length(c_pasien, 1) loop
    update public.patient_profiles
    set gender = c_pasien[v_n][2], birth_date = c_pasien[v_n][3]::date, address = c_pasien[v_n][4], city = c_pasien[v_n][5],
        province = 'Jawa Timur', onboarded_at = now() - make_interval(days => 45 - v_n)
    where id = ('da7a0000-0000-4000-b000-' || lpad(v_n::text, 12, '0'))::uuid;
  end loop;

  -- ---------------------------------------------------------------------------
  -- Praktik: data, jadwal, layanan, obat, keuangan
  -- ---------------------------------------------------------------------------
  for v_n in 1 .. array_length(c_nakes, 1) loop
    v_owner := ('da7a0000-0000-4000-a000-' || lpad(v_n::text, 12, '0'))::uuid;
    -- Bertindak sebagai pemilik praktik, supaya aturan database (stok, resep, riwayat) berjalan seperti di aplikasi.
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);

    update public.profiles set profession = c_nakes[v_n][3] where id = v_owner;
    insert into public.practices (owner_id, name, address, city, province, latitude, longitude, phone, sip_number, booking_slug,
                                  description, is_open, booking_enabled, is_listed, created_at)
    values (v_owner, c_nakes[v_n][4], c_nakes[v_n][5], c_nakes[v_n][6], 'Jawa Timur', c_nakes[v_n][7]::numeric, c_nakes[v_n][8]::numeric,
            c_nakes[v_n][9], c_nakes[v_n][10], c_nakes[v_n][11], c_nakes[v_n][12], true, true, true, now() - make_interval(days => 65 - v_n * 3))
    returning id into v_practice;

    insert into public.practice_hours (owner_id, day_of_week, opens_at, closes_at)
    select v_owner, split_part(s, ':', 1)::smallint, substr(split_part(s, '-', 1), 3)::time, split_part(s, '-', 2)::time
    from regexp_split_to_table(c_nakes[v_n][13], ',') s;

    insert into public.practice_closures (practice_id, closed_on, note)
    values (v_practice, make_date(extract(year from c_today)::int + 1, 1, 1), 'Libur Tahun Baru');

    insert into public.practice_services (practice_id, name, description, price, duration_minutes, sort_order)
    select v_practice, c_layanan[i][2], c_layanan[i][3], c_layanan[i][4]::bigint, c_layanan[i][5]::smallint, i * 10
    from generate_series(1, array_length(c_layanan, 1)) i where c_layanan[i][1] = c_nakes[v_n][1];

    insert into public.suppliers (practice_id, name, phone) values (v_practice, 'PBF Contoh Sehat Farma', '0800-0000-0900')
    returning id into v_supplier;

    for v_day in 1 .. array_length(c_obat, 1) loop
      continue when c_obat[v_day][1] <> c_nakes[v_n][1];
      insert into public.medicines (practice_id, generic_name, category_id, dosage_form, strength, unit, drug_class, min_stock,
                                    buy_price, sell_price, use_in_service, notes)
      values (v_practice, c_obat[v_day][2], (select id from public.medicine_categories where practice_id is null and name = c_obat[v_day][3]),
              c_obat[v_day][4], c_obat[v_day][5], c_obat[v_day][6], c_obat[v_day][7], c_obat[v_day][8]::int,
              c_obat[v_day][9]::bigint, c_obat[v_day][10]::bigint, true, 'Data contoh.')
      returning id into v_medicine;
      if c_obat[v_day][11] <> '' then
        for v_rec in select split_part(b, '/', 1) as nomor, split_part(b, '/', 2)::int as jumlah, split_part(b, '/', 3)::int as hari
                     from regexp_split_to_table(c_obat[v_day][11], ';') b loop
          perform public.receive_stock(v_medicine, v_rec.jumlah, c_today + v_rec.hari, v_rec.nomor, v_supplier, c_obat[v_day][9]::bigint, 'Stok awal');
        end loop;
      end if;
    end loop;
    update public.medicine_batches set received_on = c_today - 40, created_at = now() - interval '40 days' where practice_id = v_practice;
    update public.stock_movements set created_at = now() - interval '40 days' where practice_id = v_practice;

    -- Catatan keuangan 40 hari terakhir di luar pasien aplikasi: 1–3 pemasukan setiap hari buka, belanja rutin.
    for v_day in reverse 40 .. 1 loop
      v_date := c_today - v_day;
      v_seed := (v_day * 7 + v_n * 13) % 11;
      if exists (select 1 from public.practice_hours where owner_id = v_owner and day_of_week = extract(dow from v_date)) then
        insert into public.transactions (owner_id, kind, amount, category, note, occurred_on, created_at)
        select v_owner, 'masuk', s.price * (1 + (v_seed + k) % 2), s.name, null, v_date, (v_date + time '18:00') at time zone 'Asia/Jakarta'
        from generate_series(1, 1 + v_seed % 3) k
        join lateral (select name, price from public.practice_services where practice_id = v_practice and price is not null
                      order by sort_order offset (v_seed + k) % 3 limit 1) s on true;
      end if;
      if v_day in (38, 24, 10) then
        insert into public.transactions (owner_id, kind, amount, category, note, occurred_on, created_at)
        values (v_owner, 'keluar', 150000 + v_seed * 20000, (array['Beli Obat', 'Alat & Bahan', 'Beli Obat'])[(v_day / 10)], null, v_date, (v_date + time '10:00') at time zone 'Asia/Jakarta');
      elsif v_day in (30, 2) then
        insert into public.transactions (owner_id, kind, amount, category, note, occurred_on, created_at)
        values (v_owner, 'keluar', case when v_day = 30 then 850000 else 265000 end, case when v_day = 30 then 'Sewa Tempat' else 'Listrik & Air' end,
                null, v_date, (v_date + time '09:00') at time zone 'Asia/Jakarta');
      end if;
    end loop;

    -- Pasien yang datang langsung, tanpa aplikasi: datanya di praktik, dan bookingnya dicatat manual hari ini / besok.
    for v_day in 1 .. 3 loop
      insert into public.patients (owner_id, full_name, gender, birth_date, phone, address, created_at)
      values (v_owner, c_langsung[(v_n - 1) * 3 + v_day][1], c_langsung[(v_n - 1) * 3 + v_day][2], c_langsung[(v_n - 1) * 3 + v_day][3]::date,
              '0800-0000-' || (2000 + v_n * 10 + v_day), c_nakes[v_n][6], now() - make_interval(days => 5 * v_day));
      -- Pilih layanan yang cocok untuk siapa saja (di praktik bidan: imunisasi / periksa anak).
      select id, name, duration_minutes into v_service from public.practice_services
      where practice_id = v_practice and (v_n <> 1 or name in ('Imunisasi Anak', 'Periksa Bayi & Balita')) order by sort_order offset (v_day - 1) % 2 limit 1;
      -- v_day 1: jam pertama hari ini (kalau sudah lewat berarti sudah selesai dilayani); 2 dan 3: jam kosong hari ini atau besok.
      select d.tgl, s.starts_at, s.ends_at, s.available into v_rec
      from (values (c_today), (c_today + 1), (c_today + 2), (c_today + 3)) d (tgl)
      cross join lateral private.practice_slots(v_practice, d.tgl, v_service.duration_minutes) s
      where (s.available or v_day = 1)
        and not exists (select 1 from public.bookings b where b.owner_id = v_owner and b.booking_date = d.tgl and b.booking_time < s.ends_at and b.end_time > s.starts_at)
      order by d.tgl, s.starts_at offset case when v_day = 1 then 0 else v_day - 1 end limit 1;
      if found then
        insert into public.bookings (owner_id, patient_name, patient_phone, booking_date, booking_time, end_time, service, service_id, status, source, created_at)
        values (v_owner, c_langsung[(v_n - 1) * 3 + v_day][1], '0800-0000-' || (2000 + v_n * 10 + v_day), v_rec.tgl, v_rec.starts_at, v_rec.ends_at, v_service.name, v_service.id,
                case when v_day = 1 and not v_rec.available then 'selesai' else 'dikonfirmasi' end, 'manual', now() - interval '1 day');
      end if;
    end loop;
  end loop;

  -- ---------------------------------------------------------------------------
  -- Janji temu dari aplikasi pasien
  -- ---------------------------------------------------------------------------
  -- Setiap pasien: satu kunjungan yang sudah selesai dan satu janji yang akan datang; sebagian punya janji
  -- yang ditolak praktik atau dibatalkan sendiri. Jam diambil dari slot yang benar-benar kosong.
  for v_n in 1 .. array_length(c_pasien, 1) loop
    v_uid := ('da7a0000-0000-4000-b000-' || lpad(v_n::text, 12, '0'))::uuid;

    for v_rec in
      select * from (values
        (((v_n - 1) % 5) + 1, 'selesai', -(4 + v_n), 0),
        ((v_n % 5) + 1, case when v_n % 3 = 0 then 'baru' else 'dikonfirmasi' end, case when v_n % 4 = 0 then 0 else 1 + v_n % 9 end, 1),
        (((v_n / 5 + v_n) % 5) + 1, case when v_n % 5 = 0 then 'ditolak' when v_n % 7 = 0 then 'batal' end, 2 + v_n % 6, 2)
      ) as j (praktik, status, geser, urutan)
      where j.status is not null
    loop
      v_owner := ('da7a0000-0000-4000-a000-' || lpad(v_rec.praktik::text, 12, '0'))::uuid;
      select id into v_practice from public.practices where owner_id = v_owner;
      -- Praktik bidan: pasien laki-laki atau di atas 45 tahun datang untuk anak / cucunya.
      v_child := v_rec.praktik = 1 and (c_pasien[v_n][2] = 'L' or c_pasien[v_n][3]::date < c_today - 45 * 365);
      v_for := case when v_child then case when c_pasien[v_n][3]::date < c_today - 45 * 365 then 'Cucu ' else 'Anak ' end || split_part(c_pasien[v_n][1], ' ', 1)
                    when v_n in (3, 15) and v_rec.urutan = 1 and v_rec.praktik <> 1 then 'Anak ' || split_part(c_pasien[v_n][1], ' ', 1) end;
      select id, name, duration_minutes, price into v_service from public.practice_services
      where practice_id = v_practice and (not v_child or name in ('Imunisasi Anak', 'Periksa Bayi & Balita'))
      order by sort_order offset (v_n + v_rec.urutan) % (case when v_child then 2 else 3 end) limit 1;
      if v_service.name in ('Imunisasi Anak', 'Periksa Bayi & Balita') then
        v_for := coalesce(v_for, 'Anak ' || split_part(c_pasien[v_n][1], ' ', 1));
      end if;

      -- Hari buka terdekat dari tanggal yang diinginkan (maju untuk yang akan datang, mundur untuk yang lalu).
      v_date := null;
      for v_day in 0 .. 9 loop
        select s.starts_at into v_time
        from private.practice_slots(v_practice, c_today + v_rec.geser + v_day * (case when v_rec.geser < 0 then -1 else 1 end), v_service.duration_minutes) s
        where (s.available or v_rec.geser < 0)
          and not exists (
            select 1 from public.bookings b
            where b.owner_id = v_owner and b.booking_date = c_today + v_rec.geser + v_day * (case when v_rec.geser < 0 then -1 else 1 end)
              and b.booking_time < s.ends_at and b.end_time > s.starts_at)
        order by md5(v_n::text || v_rec.urutan::text || s.starts_at::text) limit 1;
        if found then
          v_date := c_today + v_rec.geser + v_day * (case when v_rec.geser < 0 then -1 else 1 end);
          exit;
        end if;
      end loop;
      continue when v_date is null;

      perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
      insert into public.bookings (owner_id, patient_user_id, patient_name, patient_phone, booking_date, booking_time, end_time, service, service_id,
                                   complaint, status, source, booked_by, created_at)
      values (v_owner, v_uid, coalesce(v_for, c_pasien[v_n][1]),
              '0800-0000-' || (1000 + v_n), v_date, v_time, v_time + make_interval(mins => v_service.duration_minutes), v_service.name, v_service.id,
              c_keluhan[1 + (v_n + v_rec.urutan) % 6], 'baru', 'online',
              case when v_for is not null then c_pasien[v_n][1] end,
              least(now() - make_interval(hours => v_n), (v_date - 3 + time '19:00') at time zone 'Asia/Jakarta'))
      returning id into v_booking;

      -- Praktik memproses janji itu (trigger ikut membuat notifikasi untuk pasien).
      if v_rec.status = 'batal' then
        update public.bookings set status = 'batal' where id = v_booking;
      elsif v_rec.status <> 'baru' then
        perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
        if v_rec.status = 'ditolak' then
          update public.bookings set status = 'ditolak', status_note = c_alasan[1 + v_n % 3] where id = v_booking;
        else
          update public.bookings set status = 'dikonfirmasi' where id = v_booking;
        end if;
        if v_rec.status = 'selesai' then
          update public.bookings set status = 'selesai' where id = v_booking;
          insert into public.patients (owner_id, full_name, gender, birth_date, phone, address, created_at)
          values (v_owner, coalesce(v_for, c_pasien[v_n][1]), case when v_for is null then c_pasien[v_n][2] else (array['L', 'P'])[1 + v_n % 2] end,
                  case when v_for is null then c_pasien[v_n][3]::date else c_today - 400 - v_n * 40 end, '0800-0000-' || (1000 + v_n), c_pasien[v_n][4],
                  (v_date + v_time) at time zone 'Asia/Jakarta')
          returning id into v_patient;
          if v_service.price is not null then
            insert into public.transactions (owner_id, kind, amount, category, note, occurred_on, created_at)
            values (v_owner, 'masuk', v_service.price, v_service.name, 'Pasien: ' || coalesce(v_for, c_pasien[v_n][1]), v_date, (v_date + v_time) at time zone 'Asia/Jakarta');
          end if;

          -- Resep untuk sebagian kunjungan: obat yang stoknya cukup, langsung diselesaikan (stok berkurang).
          if v_n % 2 = 1 then
            insert into public.prescriptions (practice_id, patient_id, patient_name, booking_id, created_at)
            values (v_practice, v_patient, coalesce(v_for, c_pasien[v_n][1]), v_booking, (v_date + v_time) at time zone 'Asia/Jakarta')
            returning id into v_rx;
            for v_item in select id, unit from public.medicine_inventory where practice_id = v_practice and stock >= 20 order by generic_name offset v_n % 2 limit 2 loop
              insert into public.prescription_items (prescription_id, practice_id, medicine_id, dose, frequency, duration, quantity, route, instructions)
              values (v_rx, v_practice, v_item.id, '1 ' || v_item.unit, (array['1x sehari', '2x sehari', '3x sehari'])[1 + v_n % 3], '3 hari', 3 * (1 + v_n % 3), 'Oral', 'Sesudah makan');
            end loop;
            if exists (select 1 from public.prescription_items where prescription_id = v_rx) then
              perform public.complete_prescription(v_rx);
              update public.prescriptions set completed_at = (v_date + v_time + interval '20 minutes') at time zone 'Asia/Jakarta' where id = v_rx;
              update public.stock_movements m set created_at = (v_date + v_time + interval '20 minutes') at time zone 'Asia/Jakarta'
              from public.prescription_items i where i.id = m.prescription_item_id and i.prescription_id = v_rx;
            else
              delete from public.prescriptions where id = v_rx;
            end if;
          end if;
        end if;
      end if;
    end loop;

    -- Praktik favorit: praktik yang pernah dikunjungi, dan untuk sebagian pasien satu lagi.
    insert into public.patient_favorites (patient_id, practice_id, created_at)
    select v_uid, pr.id, now() - make_interval(days => 3)
    from public.practices pr
    where pr.owner_id in (('da7a0000-0000-4000-a000-' || lpad((((v_n - 1) % 5) + 1)::text, 12, '0'))::uuid,
                          case when v_n % 3 = 0 then ('da7a0000-0000-4000-a000-' || lpad(((v_n % 5) + 1)::text, 12, '0'))::uuid end);
  end loop;

  -- Satu draf resep per praktik yang punya obat, untuk mencoba tombol "Selesaikan resep".
  for v_rec in select pr.id, pr.owner_id from public.practices pr join auth.users u on u.id = pr.owner_id where u.email like '%@nakesa.test' loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_rec.owner_id, 'role', 'authenticated')::text, true);
    select id, full_name into v_item from public.patients where owner_id = v_rec.owner_id order by created_at desc limit 1;
    insert into public.prescriptions (practice_id, patient_id, patient_name, notes) values (v_rec.id, v_item.id, v_item.full_name, 'Kontrol lagi bila belum membaik.')
    returning id into v_rx;
    insert into public.prescription_items (prescription_id, practice_id, medicine_id, dose, frequency, duration, quantity, instructions)
    select v_rx, v_rec.id, i.id, '1 ' || i.unit, '2x sehari', '3 hari', least(6, i.stock), 'Sesudah makan'
    from public.medicine_inventory i where i.practice_id = v_rec.id and i.stock >= 6 order by i.generic_name limit 1;
  end loop;

  -- Waktu notifikasi mengikuti waktu janjinya. Dianggap sudah dibaca: notifikasi pasien yang lebih dari 3 hari
  -- lalu, dan notifikasi nakes yang bookingnya sudah diproses.
  update public.notifications n
  set created_at = least(now() - interval '30 minutes', b.created_at + case n.kind
        when 'booking_baru' then interval '0' when 'selesai' then interval '3 days' else interval '2 hours' end)
  from public.bookings b where b.id = n.booking_id and n.user_id::text like 'da7a0000-0000-4000-_000-%';
  update public.notifications n set read_at = n.created_at + interval '1 hour'
  from public.bookings b
  where b.id = n.booking_id
    and ((n.user_id::text like 'da7a0000-0000-4000-b000-%' and n.created_at < now() - interval '3 days')
      or (n.user_id::text like 'da7a0000-0000-4000-a000-%' and b.status <> 'baru'));

  -- Satu pesan dari setiap nakes ke pasien yang punya janji terkonfirmasi (contoh push dari praktik).
  for v_rec in
    select distinct on (b.owner_id) b.owner_id, b.patient_user_id, b.id
    from public.bookings b
    where b.owner_id::text like 'da7a0000-0000-4000-a000-%' and b.patient_user_id is not null
      and b.status = 'dikonfirmasi' and b.booking_date >= c_today
    order by b.owner_id, b.booking_date, b.booking_time
  loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_rec.owner_id, 'role', 'authenticated')::text, true);
    perform public.practice_send_message(v_rec.patient_user_id, 'Mohon datang 10 menit lebih awal dan bawa buku periksa Anda.', v_rec.id);
  end loop;

  perform set_config('request.jwt.claims', '', true);
end;
$seed$;

commit;

-- Ringkasan
select 'akun nakes' as data, count(*) from public.profiles where email like '%@nakesa.test' and role <> 'PATIENT'
union all select 'akun pasien', count(*) from public.profiles where email like '%@nakesa.test' and role = 'PATIENT'
union all select 'janji temu', count(*) from public.bookings b join auth.users u on u.id = b.owner_id where u.email like '%@nakesa.test'
union all select 'catatan pasien di praktik', count(*) from public.patients p join auth.users u on u.id = p.owner_id where u.email like '%@nakesa.test'
union all select 'obat', count(*) from public.medicines m join public.practices pr on pr.id = m.practice_id join auth.users u on u.id = pr.owner_id where u.email like '%@nakesa.test'
union all select 'resep', count(*) from public.prescriptions m join public.practices pr on pr.id = m.practice_id join auth.users u on u.id = pr.owner_id where u.email like '%@nakesa.test'
union all select 'transaksi', count(*) from public.transactions t join auth.users u on u.id = t.owner_id where u.email like '%@nakesa.test'
union all select 'notifikasi', count(*) from public.notifications n join auth.users u on u.id = n.user_id where u.email like '%@nakesa.test';
