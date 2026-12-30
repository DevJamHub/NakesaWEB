-- Menghapus semua akun dummy (@nakesa.test) beserta seluruh datanya. Jalankan sebelum NAKESA dipakai pasien
-- sungguhan, karena praktik dummy ikut tampil di pencarian aplikasi Nakesa Patient.
-- Akun lain tidak disentuh.
--
-- Catatan: foto dan dokumen yang diunggah dari akun dummy harus dihapus lewat menu Storage di Supabase
-- (folder yang namanya diawali "da7a0000-").

delete from auth.users where email like '%@nakesa.test';
