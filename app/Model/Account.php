<?php
// CLASS Account: akun yang sedang login beserta semua datanya di folder data/akun-<id>/.
// Setiap tabel yang dibuka lewat class ini otomatis milik akun tersebut: tidak ada cara untuk
// membaca folder akun lain.
//
// Class turunannya, SupabaseAccount, dipakai kalau NAKESA terhubung ke Supabase. Di sana data tiap akun
// dipisahkan oleh Row Level Security.

class Account
{
    // Tabel yang barisnya ditandai owner_id (id akun) atau practice_id (id praktik), sama seperti dulu.
    protected const OWNER_TABLES = ['practices', 'patients', 'transactions', 'practice_hours', 'bookings'];

    protected User $user;
    protected ?array $practice = null;

    public function __construct(User $user)
    {
        $this->user = $user;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    /** Satu tabel milik akun ini. */
    public function table(string $name): Table
    {
        $fixed = in_array($name, self::OWNER_TABLES, true)
            ? ['owner_id' => $this->user->getId()]
            : ['practice_id' => $this->requirePractice()['id']];
        return new Table($name, $this->user->getDataFolder(), $fixed);
    }

    /** Praktik milik akun ini, atau null kalau belum dibuat (masih di halaman onboarding). */
    public function practice(): ?array
    {
        return $this->practice ??= $this->table('practices')->all()[0] ?? null;
    }

    public function requirePractice(): array
    {
        return $this->practice() ?? throw new AppError('Lengkapi data praktik Anda dulu.', 409);
    }

    /** Buat praktik (onboarding). Setiap akun punya satu praktik dengan kode link booking acak. */
    public function createPractice(array $input): array
    {
        $this->requireNoPractice();
        $practices = new Table('practices', $this->user->getDataFolder(), [
            'owner_id' => $this->user->getId(),
            'booking_slug' => substr(str_replace('-', '', uuid()), 0, 10),
        ]);
        return $this->practice = $practices->insert($input);
    }

    protected function requireNoPractice(): void
    {
        if ($this->practice() !== null) {
            throw new AppError('Data yang sama sudah ada.', 409);
        }
    }

    public function updatePractice(array $changes): array
    {
        $practice = $this->requirePractice();
        $after = array_merge($practice, $changes);
        if (($after['latitude'] ?? null) === null xor ($after['longitude'] ?? null) === null) {
            throw new AppError('Lokasi praktik belum lengkap.');
        }
        return $this->practice = $this->table('practices')->update($practice['id'], $changes);
    }

    /** Hapus pasien. Resepnya tetap ada, hanya tautannya ke data pasien yang dilepas. */
    public function deletePatient(string $id): void
    {
        $this->transaction(function () use ($id) {
            $this->table('patients')->delete($id);
            if ($this->practice()) {
                $this->table('prescriptions')->change(fn (array $all) => array_map(
                    fn ($rx) => $rx['patient_id'] === $id ? array_merge($rx, ['patient_id' => null]) : $rx, $all));
            }
        });
    }

    /** Ganti seluruh jadwal mingguan. $sessions sudah diperiksa: [['day_of_week' =>, 'opens_at' =>, 'closes_at' =>], …]. */
    public function replaceHours(array $sessions): array
    {
        $hours = $this->table('practice_hours');
        $rows = array_map(fn ($session) => $hours->newRow($session), $sessions);
        $hours->change(fn () => $rows);
        return $rows;
    }

    protected function booking(string $id): array
    {
        return $this->table('bookings')->find($id) ?? throw new AppError('Booking tidak ditemukan.', 404);
    }

    /** Jam di tanggal itu untuk memindahkan satu booking: [['start' => '08:00', 'end' => '08:30', 'available' => true], …] */
    public function bookingSlots(string $id, string $date): array
    {
        $this->booking($id);
        return PublicPractice::isBookableDate($date) ? PublicPractice::slotsOn($this, $date, $id) : [];
    }

    /** Pindahkan booking ke tanggal dan jam lain. Memindahkan booking baru berarti praktik menerimanya di jam itu. */
    public function rescheduleBooking(string $id, string $date, string $time): array
    {
        return $this->transaction(function () use ($id, $date, $time) {
            $booking = $this->booking($id);
            if (!in_array($booking['status'], ['baru', 'dikonfirmasi'], true)) {
                throw new AppError('Booking yang sudah selesai atau dibatalkan tidak bisa dipindah.');
            }
            if (!PublicPractice::isBookableDate($date)) {
                throw new AppError('Pilih tanggal antara hari ini dan ' . BOOKING_DAYS_AHEAD . ' hari ke depan.');
            }
            if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $time)) {
                throw new AppError('Pilih jam yang baru.');
            }
            if ($date === $booking['booking_date'] && $time === substr($booking['booking_time'] ?? '', 0, 5)) {
                throw new AppError('Jadwalnya masih sama. Pilih tanggal atau jam lain.');
            }
            if (PublicPractice::isClosedOn($this, $date)) {
                throw new AppError('Praktik libur pada tanggal ini. Pilih tanggal lain.');
            }
            if ($this->table('practice_hours')->count() > 0) {
                $free = array_filter(PublicPractice::slotsOn($this, $date, $id), fn ($s) => $s['start'] === $time && $s['available']);
                if (!$free) {
                    throw new AppError('Jam ini sudah terisi atau di luar jadwal praktik. Pilih jam lain.');
                }
            } elseif ($date === todayISO() && $time <= date('H:i')) {
                throw new AppError('Jam yang dipilih sudah lewat. Pilih jam lain.');
            }
            return $this->table('bookings')->update($id, ['booking_date' => $date, 'booking_time' => $time, 'status' => 'dikonfirmasi']);
        });
    }

    /** Push ke HP pasien dari satu booking. Mode demo tidak punya aplikasi pasien (lihat SupabaseAccount). */
    public function messagePatient(string $bookingId, string $body): array
    {
        $this->booking($bookingId);
        throw new AppError('Pasien ini tidak memakai aplikasi Nakesa Patient. Hubungi lewat WhatsApp.');
    }

    /** Saldo kas (uang masuk - uang keluar) sebelum tanggal itu. */
    public function balanceBefore(string $date): int
    {
        $balance = 0;
        foreach ($this->table('transactions')->query([['occurred_on', '<', $date]]) as $t) {
            $balance += $t['kind'] === 'masuk' ? $t['amount'] : -$t['amount'];
        }
        return $balance;
    }

    public function inventory(): Inventory
    {
        return new Inventory($this);
    }

    public function prescriptionBook(): PrescriptionBook
    {
        return new PrescriptionBook($this);
    }

    /**
     * Jalankan beberapa perubahan sebagai satu kesatuan (misalnya stok + riwayat stok), dengan satu kunci
     * untuk seluruh folder akun, supaya tidak ada dua penyimpanan yang saling bertabrakan.
     */
    public function transaction(callable $work): mixed
    {
        $folder = DATA_DIR . '/' . $this->user->getDataFolder();
        if (!is_dir($folder)) {
            mkdir($folder, 0775, true);
        }
        $lock = fopen("$folder/.lock", 'c');
        flock($lock, LOCK_EX);
        try {
            return $work();
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
}
