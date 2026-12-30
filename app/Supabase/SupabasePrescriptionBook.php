<?php
// CLASS SupabasePrescriptionBook: resep di Supabase. create() dan update() memakai kode class induknya;
// yang berbeda hanya cara mengambil daftar (sekaligus dengan obatnya) dan pekerjaan yang harus
// berjalan sebagai satu kesatuan di database.

class SupabasePrescriptionBook extends PrescriptionBook
{
    private const ITEM_COLUMNS = 'id,medicine_id,dose,frequency,duration,quantity,route,instructions,created_at';

    private SupabaseClient $supabase;

    public function __construct(Account $account, SupabaseClient $supabase)
    {
        parent::__construct($account);
        $this->supabase = $supabase;
    }

    public function list(): array
    {
        return $this->supabase->select('prescriptions', [
            ['select', 'id,patient_id,patient_name,booking_id,status,notes,created_at,completed_at,'
                . 'prescription_items(' . self::ITEM_COLUMNS . ',medicines(generic_name,unit))'],
            ['order', 'created_at.desc,id.asc'],
        ], 200);
    }

    /** Obat di dalam resep ikut terhapus (on delete cascade). */
    public function delete(string $id): void
    {
        $this->requireDraft($id);
        $this->account->table('prescriptions')->delete($id);
    }

    public function replaceItems(string $prescriptionId, array $items): array
    {
        $table = $this->account->table('prescription_items');
        $rows = array_map(fn ($item) => $table->validate(is_array($item) ? $item : [], false), $items);
        return array_map(fn ($row) => $this->itemRow($row), $this->supabase->rpc('replace_prescription_items', [
            'p_prescription_id' => $prescriptionId,
            'p_items' => $rows,
        ]));
    }

    public function itemsForMedicine(string $medicineId): array
    {
        return $this->supabase->select('prescription_items', [
            ['select', 'id,dose,frequency,duration,quantity,route,created_at,prescriptions(patient_name,status,completed_at)'],
            ['medicine_id', "eq.$medicineId"], ['order', 'created_at.desc,id.asc'],
        ], 50);
    }

    /** Stok obat berkurang dan status berubah dalam satu transaksi database. */
    public function complete(string $id): void
    {
        $this->supabase->rpc('complete_prescription', ['p_prescription_id' => $id]);
    }
}
