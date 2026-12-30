<?php
// CLASS SupabasePublicPractice: profil praktik, jam kosong, dan booking dari pasien tanpa login, lewat fungsi
// database get_public_practice, get_public_slots, dan create_booking. Jam yang sudah dipesan dari aplikasi
// Nakesa Patient ikut terhitung, karena keduanya memakai aturan slot yang sama (private.practice_slots).

class SupabasePublicPractice extends PublicPractice
{
    private SupabaseClient $supabase;

    public function __construct(SupabaseClient $supabase)
    {
        $this->supabase = $supabase;
    }

    public function find(string $slug): ?array
    {
        if (!$this->isSlug($slug)) {
            return null;
        }
        return $this->supabase->rpc('get_public_practice', ['p_slug' => $slug]) ?: null;
    }

    public function slots(string $slug, string $date): array
    {
        if (!$this->isSlug($slug) || !self::isBookableDate($date)) {
            return [];
        }
        return $this->supabase->rpc('get_public_slots', ['p_slug' => $slug, 'p_date' => $date]);
    }

    public function servicePrices(): array
    {
        return $this->supabase->rpc('public_service_prices', []);
    }

    public function book(string $slug, array $input): string
    {
        $text = fn (string $name, int $max) => mb_substr(trim((string) ($input[$name] ?? '')), 0, $max) ?: null;
        try {
            return $this->supabase->rpc('create_booking', [
                'p_slug' => $slug,
                'p_name' => $text('p_name', 120),
                'p_phone' => $text('p_phone', 30),
                'p_date' => $text('p_date', 10),
                'p_time' => $text('p_time', 8),
                'p_service' => $text('p_service', 80),
                'p_complaint' => $text('p_complaint', 500),
            ]);
        } catch (AppError $error) {
            // Kode slot_taken membuat halaman booking memuat ulang jam yang masih kosong.
            if (str_contains($error->getMessage(), 'sudah dipesan')) {
                throw new AppError($error->getMessage(), 409, 'slot_taken');
            }
            throw $error;
        }
    }
}
