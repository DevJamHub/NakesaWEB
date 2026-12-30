<?php
// CONTROLLER catatan keuangan, uang masuk / keluar (api/transactions.php). Model: tabel transactions.

class TransactionController
{
    private Account $account;
    private Table $transactions;

    public function __construct(Account $account)
    {
        $this->account = $account;
        $this->transactions = $account->table('transactions');
    }

    /** Catatan di antara dua tanggal (boleh kosong), urut tanggal lalu waktu dicatat. */
    public function index(string $from, string $to): array
    {
        $between = [];
        if ($from !== '') {
            $between[] = ['occurred_on', '>=', $from];
        }
        if ($to !== '') {
            $between[] = ['occurred_on', '<=', $to];
        }
        return $this->transactions->query($between, [['occurred_on', 'asc'], ['created_at', 'asc']]);
    }

    /** {"balance": 1500000}: saldo sebelum tanggal itu. */
    public function balance(string $before): array
    {
        return ['balance' => $this->account->balanceBefore($before ?: todayISO())];
    }

    public function store(array $input): array
    {
        return $this->transactions->insert($input);
    }

    public function update(string $id, array $changes): array
    {
        return $this->transactions->update($id, $changes);
    }

    public function destroy(string $id): array
    {
        $this->transactions->delete($id);
        return ['ok' => true];
    }
}
