<?php
// CONTROLLER data pasien (api/patients.php). Model: tabel patients milik akun yang login.

class PatientController
{
    private Account $account;
    private Table $patients;

    public function __construct(Account $account)
    {
        $this->account = $account;
        $this->patients = $account->table('patients');
    }

    /** Semua pasien, urut nama. */
    public function index(): array
    {
        return $this->patients->query([], [['full_name', 'asc']]);
    }

    /** {"total": 12, "since": 3}: jumlah pasien dan pasien baru sejak tanggal itu (kartu di Beranda). */
    public function counts(string $since): array
    {
        $since = date('c', strtotime($since) ?: strtotime('-7 days'));
        return [
            'total' => $this->patients->count(),
            'since' => $this->patients->count([['created_at', '>=', $since]]),
        ];
    }

    public function store(array $input): array
    {
        return $this->patients->insert($input);
    }

    public function update(string $id, array $changes): array
    {
        return $this->patients->update($id, $changes);
    }

    public function destroy(string $id): array
    {
        $this->account->deletePatient($id);
        return ['ok' => true];
    }
}
