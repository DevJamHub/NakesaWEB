<?php
// Dimuat paling awal oleh setiap file PHP (api/*.php dan php/praktik.php):
// pengaturan, aturan tabel, fungsi bantu, dan semua class Model.

date_default_timezone_set('Asia/Jakarta');

require __DIR__ . '/env.php';
require __DIR__ . '/config.php';
require __DIR__ . '/schema.php';
require __DIR__ . '/helpers.php';

// MODEL (Week 7): class yang mengelola data dan aturannya (dibuat di Week 6), menyimpan di file JSON.
require __DIR__ . '/Model/AppError.php';
require __DIR__ . '/Model/JsonStore.php';
require __DIR__ . '/Model/Table.php';
require __DIR__ . '/Model/User.php';
require __DIR__ . '/Model/UserRepository.php';
require __DIR__ . '/Model/Auth.php';
require __DIR__ . '/Model/Account.php';
require __DIR__ . '/Model/Inventory.php';
require __DIR__ . '/Model/PrescriptionBook.php';
require __DIR__ . '/Model/PublicPractice.php';


// Class turunan yang menyimpan data di Supabase. Harus dimuat setelah class induknya.
require __DIR__ . '/Supabase/SupabaseClient.php';
require __DIR__ . '/Supabase/SupabaseTable.php';
require __DIR__ . '/Supabase/SupabaseAccount.php';
require __DIR__ . '/Supabase/SupabaseInventory.php';
require __DIR__ . '/Supabase/SupabasePrescriptionBook.php';
require __DIR__ . '/Supabase/SupabasePublicPractice.php';
require __DIR__ . '/Supabase/SupabaseAuth.php';

/** Koneksi Supabase, atau null di mode demo (SUPABASE_URL kosong). */
function supabase(): ?SupabaseClient
{
    static $client = null;
    if ($client === null && SUPABASE_URL !== '' && SUPABASE_PUBLISHABLE_KEY !== '') {
        $client = new SupabaseClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    }
    return $client;
}

/** Bagian praktik yang boleh dilihat pasien tanpa login (halaman booking dan profil praktik). */
function publicPractice(): PublicPractice
{
    return supabase() ? new SupabasePublicPractice(supabase()) : new PublicPractice(userRepository());
}

function userRepository(): UserRepository
{
    return new UserRepository(new JsonStore('users'));
}

// Mode demo punya akun contoh yang kata sandinya diketahui umum, jadi tidak boleh menyala di server sungguhan.
if (APP_ENV === 'production' && supabase() === null) {
    error_log('[nakesa] SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY belum diisi, padahal APP_ENV=production.');
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    exit('NAKESA belum selesai dipasang: isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di pengaturan server.');
}
