<?php
// CLASS SupabaseAccount: akun yang sedang login dengan data di Supabase. Method-nya sama dengan class Account,
// jadi Controller tidak berubah. Data akun lain tidak bisa terbaca karena dijaga Row Level Security.

class SupabaseAccount extends Account
{
    private SupabaseClient $supabase;

    public function __construct(User $user, SupabaseClient $supabase)
    {
        parent::__construct($user);
        $this->supabase = $supabase;
    }

    public function table(string $name): Table
    {
        // Tabel milik praktik (obat, resep, supplier, …) sudah dibatasi Row Level Security. practice_services
        // pengecualian: layanan praktik lain yang tampil di Nakesa Patient boleh dibaca semua akun,
        // jadi harus disaring dengan id praktik sendiri.
        $scope = in_array($name, self::OWNER_TABLES, true) ? ['owner_id' => $this->user->getId()] : [];
        if ($name === 'practice_services') {
            $scope = ['practice_id' => $this->requirePractice()['id']];
        }
        return new SupabaseTable($name, $this->supabase, $scope);
    }

    /** Kode link booking dan keanggotaan admin dibuat otomatis oleh database. */
    public function createPractice(array $input): array
    {
        $this->requireNoPractice();
        return $this->practice = $this->table('practices')->insert($input);
    }

    /** Tautan di resep dilepas oleh database (on delete set null). */
    public function deletePatient(string $id): void
    {
        $this->table('patients')->delete($id);
    }

    public function replaceHours(array $sessions): array
    {
        return $this->supabase->rpc('replace_practice_hours', ['p_hours' => $sessions]);
    }

    public function bookingSlots(string $id, string $date): array
    {
        return $this->supabase->rpc('practice_booking_slots', ['p_booking_id' => $id, 'p_date' => $date]);
    }

    /** Pemeriksaan jam dan pemberitahuan ke pasien (aplikasi + push) dikerjakan database. */
    public function rescheduleBooking(string $id, string $date, string $time): array
    {
        $this->supabase->rpc('practice_reschedule_booking', ['p_booking_id' => $id, 'p_date' => $date, 'p_time' => $time ?: null]);
        return $this->booking($id);
    }

    /** {"id", "pushed"}: pushed = false kalau pasien belum mengizinkan notifikasi (pesannya tetap muncul di aplikasinya). */
    public function messagePatient(string $bookingId, string $body): array
    {
        $patientId = $this->booking($bookingId)['patient_user_id']
            ?? throw new AppError('Pasien ini tidak memakai aplikasi Nakesa Patient. Hubungi lewat WhatsApp.');
        return $this->supabase->rpc('practice_send_message',
            ['p_patient_id' => $patientId, 'p_body' => $body, 'p_booking_id' => $bookingId]);
    }

    public function balanceBefore(string $date): int
    {
        return (int) $this->supabase->rpc('transaction_balance', ['p_before' => $date]);
    }

    public function inventory(): Inventory
    {
        return new SupabaseInventory($this, $this->supabase);
    }

    public function prescriptionBook(): PrescriptionBook
    {
        return new SupabasePrescriptionBook($this, $this->supabase);
    }

    /** Tidak perlu kunci file: pekerjaan yang menyentuh banyak tabel berjalan di dalam satu fungsi database. */
    public function transaction(callable $work): mixed
    {
        return $work();
    }
}
