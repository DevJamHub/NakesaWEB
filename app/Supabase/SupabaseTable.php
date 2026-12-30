<?php
// CLASS SupabaseTable: tabel di database Supabase. Mewarisi aturan isian dari class Table (app/schema.php),
// tetapi membaca dan menyimpan lewat SupabaseClient, bukan file JSON.
//
// $scope membatasi baris ke milik akun ini, misalnya ['owner_id' => …]. Row Level Security di database
// sudah melakukan hal yang sama; filter ini membuat query memakai index dan tidak ikut membaca baris
// yang memang boleh dilihat semua pengguna (layanan praktik lain yang tampil di Nakesa Patient).

class SupabaseTable extends Table
{
    private string $name;
    private SupabaseClient $supabase;
    private array $scope;

    public function __construct(string $name, SupabaseClient $supabase, array $scope = [])
    {
        $this->loadRules($name);
        $this->name = $name;
        $this->supabase = $supabase;
        $this->scope = $scope;
    }

    public function all(): array
    {
        return $this->query();
    }

    public function find(string $id): ?array
    {
        return $this->query([['id', '=', $id]], [], 1)[0] ?? null;
    }

    public function query(array $conditions = [], array $order = [], ?int $limit = null): array
    {
        $params = $this->filters($conditions);
        // id sebagai urutan terakhir: tanpa itu, baris dengan nilai sama bisa tertukar antar halaman.
        $order[] = ['id', 'asc'];
        $params[] = ['order', implode(',', array_map(fn ($o) => "$o[0].$o[1].nullslast", $order))];
        return $this->supabase->select($this->name, [['select', '*'], ...$params], $limit);
    }

    public function count(array $conditions = []): int
    {
        return $this->supabase->count($this->name, [['select', 'id'], ...$this->filters($conditions)]);
    }

    /** Kolom yang tidak diisi memakai nilai awal dari database (id, owner_id, created_at, status, …). */
    public function insert(array $input): array
    {
        return $this->supabase->insert($this->name, [$this->newValues($input)])[0];
    }

    public function insertMany(array $inputs): array
    {
        if (!$inputs) {
            return [];
        }
        $rows = array_map(fn ($input) => $this->newValues($input), $inputs);
        // Supabase mewajibkan kolom yang sama di setiap baris, jadi kolom yang hanya diisi di sebagian
        // baris dilengkapi dengan nilai awalnya.
        $columns = array_keys(array_merge(...$rows));
        $empty = array_combine($columns, array_map(fn ($c) => $this->columns[$c]['default'] ?? null, $columns));
        return $this->supabase->insert($this->name, array_map(fn ($row) => array_merge($empty, $row), $rows));
    }

    public function update(string $id, array $changes): array
    {
        $clean = $this->validate($changes, true);
        $rows = $clean
            ? $this->supabase->update($this->name, $this->filters([['id', '=', $id]]), $clean)
            : array_filter([$this->find($id)]);
        return $rows[0] ?? throw new AppError('Data tidak ditemukan.', 404);
    }

    public function delete(string $id): void
    {
        if (!$this->supabase->delete($this->name, $this->filters([['id', '=', $id]]))) {
            throw new AppError('Data tidak ditemukan.', 404);
        }
    }

    public function where(callable $filter): array
    {
        throw new LogicException('Pakai query(): syarat berupa function tidak bisa dikirim ke Supabase.');
    }

    public function change(callable $change): mixed
    {
        throw new LogicException('Data Supabase tidak diubah sebagai satu file. Pakai insert(), update(), atau delete().');
    }

    public function deleteWhere(callable $filter): void
    {
        throw new LogicException('Pakai delete().');
    }

    /** Isian baris baru yang sudah diperiksa: hanya kolom yang diisi. Kolom wajib yang kosong menghasilkan pesan error. */
    private function newValues(array $input): array
    {
        foreach ($this->columns as $column => $rule) {
            if (!empty($rule['required']) && ($input[$column] ?? '') === '') {
                $default = $rule['default'] ?? null;
                $input[$column] = $default === 'today' ? todayISO() : $default;
            }
        }
        return array_filter($this->validate($input, true), fn ($value) => $value !== null);
    }

    /* ---------- Menerjemahkan syarat ke bahasa PostgREST ---------- */

    private const OPERATORS = ['=' => 'eq', '!=' => 'neq', '<' => 'lt', '<=' => 'lte', '>' => 'gt', '>=' => 'gte'];

    /** [['status', '=', 'baru']] → [['owner_id', 'eq.…'], ['status', 'eq.baru']] */
    private function filters(array $conditions): array
    {
        $params = [];
        foreach ($this->scope as $column => $value) {
            $params[] = [$column, "eq.$value"];
        }
        foreach ($conditions as $condition) {
            if ($condition[0] === 'or') {
                $parts = array_map(fn ($c) => "$c[0]." . $this->expression($c[1], $c[2], true), $condition[1]);
                $params[] = ['or', '(' . implode(',', $parts) . ')'];
            } else {
                $params[] = [$condition[0], $this->expression($condition[1], $condition[2], false)];
            }
        }
        return $params;
    }

    /** $quote: di dalam or=(…) nilai harus diapit tanda kutip, karena koma dan kurung punya arti khusus. */
    private function expression(string $operator, mixed $value, bool $quote): string
    {
        if ($operator === 'in' || $operator === 'not in') {
            $list = '(' . implode(',', array_map(fn ($v) => $this->quoted((string) $v), $value)) . ')';
            return ($operator === 'in' ? 'in.' : 'not.in.') . $list;
        }
        if ($value === null) {
            return $operator === '!=' ? 'not.is.null' : 'is.null';
        }
        if (is_bool($value)) {
            return ($operator === '!=' ? 'not.is.' : 'is.') . ($value ? 'true' : 'false');
        }
        $value = (string) $value;
        if ($operator === 'sama') {
            // ilike tanpa tanda % = sama persis tanpa membedakan huruf besar/kecil. "*" tidak bisa di-escape
            // di PostgREST, jadi diganti "_" (satu huruf apa saja).
            $value = strtr($value, ['\\' => '\\\\', '%' => '\\%', '_' => '\\_', '*' => '_']);
            return 'ilike.' . ($quote ? $this->quoted($value) : $value);
        }
        return self::OPERATORS[$operator] . '.' . ($quote ? $this->quoted($value) : $value);
    }

    private function quoted(string $value): string
    {
        return '"' . strtr($value, ['\\' => '\\\\', '"' => '\\"']) . '"';
    }
}
