<?php
// CLASS SupabaseInventory: stok obat yang dihitung oleh database. Statusnya (menipis, akan kedaluwarsa, …)
// berasal dari view medicine_inventory; stok hanya berubah lewat fungsi receive_stock, record_stock_out,
// correct_stock, dan complete_prescription, yang selalu ikut mencatat riwayatnya.

class SupabaseInventory extends Inventory
{
    private SupabaseClient $supabase;

    public function __construct(Account $account, SupabaseClient $supabase)
    {
        parent::__construct($account);
        $this->supabase = $supabase;
    }

    /** Kategori bawaan (practice_id kosong) dan kategori buatan praktik sendiri. */
    public function categories(): array
    {
        return $this->supabase->select('medicine_categories', [
            ['select', 'id,name,practice_id,sort_order'], ['order', 'sort_order.asc,name.asc,id.asc'],
        ]);
    }

    public function list(): array
    {
        return $this->supabase->select('medicine_inventory', [['select', '*'], ['order', 'generic_name.asc,id.asc']]);
    }

    public function find(string $id): ?array
    {
        return $this->supabase->select('medicine_inventory', [['select', '*'], ['id', "eq.$id"]], 1)[0] ?? null;
    }

    public function attentionCount(): int
    {
        return $this->supabase->count('medicine_inventory', [
            ['select', 'id'], ['is_active', 'is.true'], ['or', '(stock_status.neq.aman,expiry_status.neq.aman)'],
        ]);
    }

    public function medicine(string $id): ?array
    {
        return $this->supabase->select('medicines', [['select', '*,medicine_categories(name)'], ['id', "eq.$id"]], 1)[0] ?? null;
    }

    public function batches(string $medicineId): array
    {
        return $this->supabase->select('medicine_batches', [
            ['select', 'id,batch_number,expires_on,received_on,buy_price,suppliers(name),medicine_stock(quantity)'],
            ['medicine_id', "eq.$medicineId"], ['order', 'expires_on.asc.nullslast,received_on.asc,id.asc'],
        ]);
    }

    public function history(string $medicineId, int $limit = 100): array
    {
        return $this->supabase->select('stock_movements', [
            ['select', 'id,movement_type,quantity,stock_after,note,created_at,created_by,medicine_batches(batch_number)'],
            ['medicine_id', "eq.$medicineId"], ['order', 'created_at.desc,id.asc'],
        ], $limit);
    }

    public function usageSince(string $medicineId, string $since): array
    {
        return $this->supabase->select('stock_movements', [
            ['select', 'quantity'], ['medicine_id', "eq.$medicineId"], ['movement_type', 'in.(resep,keluar)'],
            ['created_at', 'gte.' . date('c', strtotime($since) ?: 0)], ['order', 'id.asc'],
        ]);
    }

    /* ---------- Mengubah stok ---------- */

    public function receive(array $input): string
    {
        return $this->supabase->rpc('receive_stock', [
            'p_medicine_id' => (string) ($input['p_medicine_id'] ?? ''),
            'p_quantity' => (int) ($input['p_quantity'] ?? 0),
            'p_expires_on' => $this->optionalDate($input['p_expires_on'] ?? null),
            'p_batch_number' => $input['p_batch_number'] ?? null,
            'p_supplier_id' => $input['p_supplier_id'] ?? null,
            'p_buy_price' => $input['p_buy_price'] ?? null,
            'p_note' => $this->note($input['p_note'] ?? null),
        ]);
    }

    public function stockOut(array $input): void
    {
        $this->supabase->rpc('record_stock_out', [
            'p_batch_id' => (string) ($input['p_batch_id'] ?? ''),
            'p_type' => (string) ($input['p_type'] ?? ''),
            'p_quantity' => (int) ($input['p_quantity'] ?? 0),
            'p_note' => $this->note($input['p_note'] ?? null),
        ]);
    }

    public function correct(array $input): int
    {
        return (int) $this->supabase->rpc('correct_stock', [
            'p_batch_id' => (string) ($input['p_batch_id'] ?? ''),
            'p_counted' => $input['p_counted'] ?? null,
            'p_note' => $this->note($input['p_note'] ?? null),
        ]);
    }

    /* ---------- Data obat ---------- */

    public function addExamples(): int
    {
        return (int) $this->supabase->rpc('add_example_medicines');
    }

    /** Obat yang sudah punya batch atau dipakai di resep ditolak database (foreign key). */
    public function deleteMedicine(string $id): void
    {
        $this->account->table('medicines')->delete($id);
    }
}
