<?php
// CONTROLLER booking pasien (api/bookings.php). Model: tabel bookings milik akun yang login.
// $date adalah "hari ini" menurut browser (YYYY-MM-DD).

class BookingController
{
    private const BY_TIME = [['booking_date', 'asc'], ['booking_time', 'asc']];
    private const OPEN = ['baru', 'dikonfirmasi'];          // masih akan datang
    private const CLOSED = ['selesai', 'batal', 'ditolak']; // sudah berakhir

    private Account $account;
    private Table $bookings;

    public function __construct(Account $account)
    {
        $this->account = $account;
        $this->bookings = $account->table('bookings');
    }

    /** Semua booking, urut tanggal dan jam. */
    public function index(): array
    {
        return $this->bookings->query([], self::BY_TIME);
    }

    /** Booking hari itu (selain yang batal/ditolak), urut jam. */
    public function today(string $date): array
    {
        return $this->bookings->query([['booking_date', '=', $date], ['status', 'not in', ['batal', 'ditolak']]], self::BY_TIME);
    }

    /** {"count": 2}: booking baru yang menunggu konfirmasi (angka merah di menu). */
    public function pendingCount(string $date): array
    {
        return ['count' => $this->bookings->count([['status', '=', 'baru'], ['booking_date', '>=', $date]])];
    }

    /** Booking yang akan datang dan belum selesai/batal. */
    public function upcoming(string $date): array
    {
        return $this->bookings->query([['booking_date', '>=', $date], ['status', 'in', self::OPEN]], self::BY_TIME);
    }

    /** 100 booking yang sudah lewat, selesai, batal, atau ditolak. */
    public function history(string $date): array
    {
        return $this->bookings->query([['or', [['booking_date', '<', $date], ['status', 'in', self::CLOSED]]]],
            [['booking_date', 'desc'], ['booking_time', 'desc']], 100);
    }

    /** 10 kunjungan terakhir seorang pasien (dicocokkan dari nama atau nomor HP). */
    public function patientVisits(string $name, string $phone): array
    {
        $same = [['patient_name', 'sama', $name]];
        if ($phone !== '') {
            $same[] = ['patient_phone', '=', $phone];
        }
        return $this->bookings->query([['or', $same]], [['booking_date', 'desc']], 10);
    }

    public function store(array $input): array
    {
        return $this->bookings->insert($input);
    }

    /** Jam di tanggal itu untuk memindahkan satu booking: [{start, end, available}, …] */
    public function slots(string $id, string $date): array
    {
        return $this->account->bookingSlots($id, $date);
    }

    /** {date, time} → booking dengan jadwal baru. Pasien dari aplikasi otomatis menerima push. */
    public function reschedule(string $id, array $input): array
    {
        return $this->account->rescheduleBooking($id, (string) ($input['date'] ?? ''), (string) ($input['time'] ?? ''));
    }

    /** {body} → push jarak jauh ke HP pasien. Hanya untuk booking dari aplikasi Nakesa Patient. */
    public function message(string $id, array $input): array
    {
        return $this->account->messagePatient($id, trim((string) ($input['body'] ?? '')));
    }

    /** Misalnya {"status": "dikonfirmasi"} saat tombol Konfirmasi ditekan. Pasien dari aplikasi otomatis diberi tahu. */
    public function update(string $id, array $changes): array
    {
        return $this->bookings->update($id, $changes);
    }
}
