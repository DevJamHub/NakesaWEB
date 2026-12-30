<?php
// CLASS Practice: satu praktik nakes, seperti class President di slide Week 6 (OOP).
// Week 7: bagian dari MODEL halaman profil praktik (dibuat oleh PracticeModel, ditampilkan oleh View).
// Property menyimpan data praktik dan dibuat private, jadi hanya bisa diisi oleh constructor.
// Method menyiapkan data itu untuk halaman: nama bergelar, status, layanan, link booking & WhatsApp.

class Practice
{
    private ?string $slug;          // kode link booking; null untuk contoh praktik
    private string $name;
    private string $practitioner;   // nama nakes tanpa gelar
    private ?string $specialty;
    private ?string $sipNumber;     // nomor Surat Izin Praktik, tampil di papan praktik
    private ?string $address;
    private ?string $phone;
    private bool $isOpen;
    private bool $bookingEnabled;
    private Profession $profession; // object di dalam object
    private Schedule $schedule;
    private array $services;        // layanan milik praktik dari menu "Layanan & harga" (boleh kosong)
    private array $closures;        // tanggal libur mulai hari ini: [['date' => '2027-01-01', 'note' => 'Tahun baru'], …]

    /**
     * $data: bentuknya sama dengan jawaban PublicPractice::find() (dan $samplePractice di data.php).
     * $slug: kode link booking praktik ini, kosongkan untuk contoh praktik.
     */
    public function __construct(array $data, ?string $slug = null)
    {
        $this->slug = $slug;
        $this->name = $data['name'];
        $this->practitioner = $data['practitioner'] ?? '';
        $this->specialty = $data['specialty'];
        $this->sipNumber = $data['sip_number'] ?? null;
        $this->address = $data['address'];
        $this->phone = $data['phone'];
        $this->isOpen = $data['is_open'];
        $this->bookingEnabled = $data['booking_enabled'];
        $this->profession = Profession::find($data['profession']);
        $this->schedule = new Schedule($data['hours']);
        $this->services = $data['services'] ?? [];
        $this->closures = $data['closures'] ?? [];
    }

    public function getName(): string
    {
        return $this->name;
    }

    /** Nama nakes dengan gelar profesinya: "Bidan Siti Aminah", "dr. Andi". */
    public function getPractitioner(): string
    {
        return $this->profession->titledName($this->practitioner);
    }

    /** "Bidan", atau "Dokter Spesialis Anak" kalau spesialisasinya diisi. */
    public function getProfessionLabel(): string
    {
        return $this->specialty ? "{$this->profession->getLabel()} $this->specialty" : $this->profession->getLabel();
    }

    /** "Bidan Siti Aminah" atau "dr. Dewi Lestari, Dokter Spesialis Anak" (nama nakes bisa saja kosong). */
    public function getSubtitle(): string
    {
        $practitioner = $this->getPractitioner();
        $profession = $this->getProfessionLabel();
        // "Bidan Siti Aminah" sudah menyebut profesinya, jadi tidak perlu ditulis dua kali.
        return $practitioner !== '' && str_starts_with($practitioner, $profession)
            ? $practitioner
            : implode(', ', array_filter([$practitioner, $profession]));
    }

    public function getSipNumber(): ?string
    {
        return $this->sipNumber;
    }

    /** Tanggal libur yang akan datang, siap ditampilkan: ["1 Januari (Tahun baru)", …] */
    public function getClosureLabels(): array
    {
        return array_map(function ($closure) {
            [, $month, $day] = explode('-', $closure['date']);
            return (int) $day . ' ' . MONTHS[(int) $month - 1] . ($closure['note'] ? " ({$closure['note']})" : '');
        }, $this->closures);
    }

    public function isClosedOn(string $isoDate): bool
    {
        return in_array($isoDate, array_column($this->closures, 'date'), true);
    }

    public function getAddress(): ?string
    {
        return $this->address;
    }

    public function getProfession(): Profession
    {
        return $this->profession;
    }

    public function getSchedule(): Schedule
    {
        return $this->schedule;
    }

    /**
     * Layanan yang bisa dipilih pasien (seperti getPrograms() di slide): milik praktik dari menu
     * "Layanan & harga" (sama dengan halaman booking), atau layanan standar profesi kalau belum ada.
     * Setiap layanan: ['name' => …, 'price' => "Rp 150.000", 'duration' => "30 menit"] (kosong untuk layanan standar).
     */
    public function getServices(): array
    {
        if (count($this->services) > 0) {
            return array_map(fn ($s) => [
                'name' => $s['name'],
                'price' => $s['price'] === null ? 'Tanya harga' : rupiah((int) $s['price']),
                'duration' => "{$s['duration_minutes']} menit",
            ], $this->services);
        }
        return array_map(fn ($name) => ['name' => $name, 'price' => '', 'duration' => ''], $this->profession->getServices());
    }

    public function isOpen(): bool
    {
        return $this->isOpen;
    }

    /** Label untuk tombol "Buka / tutup" yang diatur nakes di NAKESA. */
    public function getOpenLabel(): string
    {
        if ($this->isOpen) {
            return 'Sedang buka';
        }
        return 'Sedang tutup';
    }

    public function isBookingEnabled(): bool
    {
        return $this->bookingEnabled;
    }

    /** Link ke halaman booking (dilihat dari halaman di folder php/). Contoh praktik tidak punya link. */
    public function getBookingUrl(): ?string
    {
        return $this->slug === null ? null : '../html/book.html?p=' . rawurlencode($this->slug);
    }

    /** Link chat WhatsApp ke praktik, atau null kalau praktik tidak mengisi nomor. */
    public function getChatUrl(): ?string
    {
        return $this->phone ? waLink($this->phone, "Halo $this->name, saya ingin bertanya.") : null;
    }

    /** Judul untuk tab browser dan pratinjau link saat dibagikan di WhatsApp. */
    public function getPageTitle(): string
    {
        return "$this->name: jadwal dan layanan";
    }

    public function getPageDescription(): string
    {
        return implode(', ', array_filter([$this->getSubtitle(), $this->address]))
            . '. Lihat jadwal praktik dan buat janji periksa online.';
    }
}
