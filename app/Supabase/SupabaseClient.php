<?php
// CLASS SupabaseClient: satu-satunya class yang berbicara dengan Supabase, lewat HTTP (cURL).
//   /rest/v1/<tabel>       → baca, tambah, ubah, hapus baris (PostgREST)
//   /rest/v1/rpc/<fungsi>  → fungsi database, misalnya create_booking
//   /auth/v1/…             → masuk, daftar, kata sandi (Supabase Auth)
//
// Kunci yang dipakai hanya publishable key. Setelah login, setiap permintaan membawa token milik
// pengguna itu, jadi Row Level Security di database menentukan baris mana yang boleh dibaca dan diubah.
// Service-role / secret key tidak pernah dipakai di aplikasi ini.

class SupabaseClient
{
    private const PAGE_SIZE = 1000; // batas baris per jawaban di Supabase

    private string $url;
    private string $key;
    private ?string $token = null;
    private ?CurlHandle $curl = null; // dipakai ulang supaya koneksi HTTPS tidak dibuka berkali-kali

    public function __construct(string $url, string $key)
    {
        $this->url = rtrim($url, '/');
        $this->key = $key;
    }

    /** Token pengguna yang sedang login; null = permintaan tanpa login (role anon). */
    public function setToken(?string $token): void
    {
        $this->token = $token;
    }

    public function getUrl(): string
    {
        return $this->url;
    }

    /* ---------- Tabel ---------- */

    /**
     * Baris dari sebuah tabel. $params: daftar pasangan [nama, nilai], misalnya
     * [['select', '*'], ['status', 'eq.baru'], ['order', 'booking_date.asc']].
     * Tanpa $limit semua baris diambil, 1000 per permintaan.
     */
    public function select(string $table, array $params, ?int $limit = null): array
    {
        if ($limit !== null) {
            return $this->rest('GET', $table, [...$params, ['limit', (string) $limit]])[0];
        }
        $rows = [];
        do {
            $page = $this->rest('GET', $table, [...$params, ['limit', (string) self::PAGE_SIZE], ['offset', (string) count($rows)]])[0];
            array_push($rows, ...$page);
        } while (count($page) === self::PAGE_SIZE);
        return $rows;
    }

    /** Jumlah baris yang cocok, tanpa mengunduh isinya. */
    public function count(string $table, array $params): int
    {
        [, $headers] = $this->rest('HEAD', $table, $params, null, ['Prefer: count=exact']);
        return (int) (explode('/', $headers['content-range'] ?? '*/0')[1] ?? 0);
    }

    /** Tambah satu atau beberapa baris; mengembalikan baris yang tersimpan (lengkap dengan id dan nilai awalnya). */
    public function insert(string $table, array $rows): array
    {
        return $this->rest('POST', $table, [], $rows, ['Prefer: return=representation'])[0];
    }

    public function update(string $table, array $params, array $changes): array
    {
        return $this->rest('PATCH', $table, $params, $changes, ['Prefer: return=representation'])[0];
    }

    /** Hapus baris yang cocok; mengembalikan baris yang terhapus. */
    public function delete(string $table, array $params): array
    {
        return $this->rest('DELETE', $table, $params, null, ['Prefer: return=representation'])[0];
    }

    /** Panggil fungsi database. $args memakai nama parameter fungsinya. */
    public function rpc(string $function, array $args = []): mixed
    {
        return $this->rest('POST', "rpc/$function", [], $args ?: new stdClass())[0];
    }

    /** @return array{0: mixed, 1: array} [isi jawaban, header jawaban] */
    private function rest(string $method, string $path, array $params, array|object|null $body = null, array $headers = []): array
    {
        [$status, $data, $responseHeaders] = $this->send($method, "/rest/v1/$path", $params, $body, $headers, $this->token);
        if ($status >= 400) {
            throw $this->restError($method, $status, is_array($data) ? $data : []);
        }
        return [$data ?? [], $responseHeaders];
    }

    /** Terjemahkan error database menjadi pesan yang bisa dibaca pengguna. */
    private function restError(string $method, int $status, array $error): AppError
    {
        $code = (string) ($error['code'] ?? '');
        $message = (string) ($error['message'] ?? '');
        if ($code === 'P0001') {
            return new AppError($message); // pesan dari "raise exception" di fungsi database, sudah berbahasa Indonesia
        }
        if ($status === 401 && !($code === '42501' && $this->token === null)) {
            return new AppError('Sesi Anda sudah berakhir. Silakan masuk lagi.', 401, 'not_signed_in');
        }
        switch ($code) {
            case '23505':
                return new AppError('Data yang sama sudah ada.', 409);
            case '23503':
                return $method === 'DELETE'
                    ? new AppError('Data ini masih dipakai di catatan lain, jadi tidak bisa dihapus.', 409)
                    : new AppError('Data yang dipilih tidak ditemukan. Muat ulang halaman lalu coba lagi.');
            case '23502':
                return str_contains($message, 'practice_id')
                    ? new AppError('Lengkapi data praktik Anda dulu.', 409)
                    : new AppError('Ada isian wajib yang masih kosong.');
            case '23514': // CHECK constraint
            case '22P02': // bentuk nilai salah, misalnya id yang bukan UUID
            case '22003':
            case '22007':
            case '22008':
                return new AppError('Ada isian yang tidak sesuai. Periksa kembali.');
            case '42501': // ditolak RLS atau hak akses kolom
                return new AppError('Anda tidak punya izin untuk tindakan ini.', 403);
        }
        error_log("[supabase] $method $status $code $message");
        return $this->serverError($status);
    }

    /* ---------- Akun (Supabase Auth) ---------- */

    /**
     * Permintaan ke Supabase Auth. Error memakai kode dari Supabase ("invalid_credentials", "weak_password", …),
     * yang diterjemahkan js/errors.js menjadi pesan untuk pengguna.
     */
    public function auth(string $method, string $path, array $body = [], array $params = [], ?string $token = null): array
    {
        [$status, $data] = $this->send($method, "/auth/v1/$path", $params, $body ?: null, [], $token);
        $data = is_array($data) ? $data : [];
        if ($status >= 400) {
            $code = $data['error_code'] ?? null;
            if ($code === null) {
                error_log("[supabase] auth $path $status " . json_encode($data));
                throw $this->serverError($status);
            }
            throw new AppError('Permintaan tidak bisa diproses. Silakan coba lagi.', $status, $code);
        }
        return $data;
    }

    /** Alamat lengkap yang dibuka browser, misalnya halaman masuk Google. */
    public function authUrl(string $path, array $params): string
    {
        return "$this->url/auth/v1/$path?" . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    }

    /* ---------- HTTP ---------- */

    private function serverError(int $status): AppError
    {
        if ($status === 429) {
            return new AppError('Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.', 429, 'over_request_rate_limit');
        }
        return new AppError('Server data sedang bermasalah. Coba lagi beberapa saat lagi.', 503, 'server_unavailable');
    }

    /** @return array{0: int, 1: mixed, 2: array} [kode HTTP, isi JSON, header] */
    private function send(string $method, string $path, array $params, array|object|null $body, array $headers, ?string $token): array
    {
        $query = implode('&', array_map(fn ($p) => rawurlencode($p[0]) . '=' . rawurlencode($p[1]), $params));
        $responseHeaders = [];
        $this->curl ??= curl_init();
        curl_reset($this->curl);
        curl_setopt_array($this->curl, [
            CURLOPT_URL => $this->url . $path . ($query === '' ? '' : "?$query"),
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_NOBODY => $method === 'HEAD',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_ENCODING => '', // terima jawaban terkompresi
            CURLOPT_HTTPHEADER => [
                "apikey: $this->key",
                // Publishable key hanya dikirim di header apikey; Authorization khusus untuk token pengguna.
                ...($token === null ? [] : ["Authorization: Bearer $token"]),
                'Accept: application/json',
                ...($body === null ? [] : ['Content-Type: application/json']),
                ...$headers,
            ],
            CURLOPT_HEADERFUNCTION => function ($curl, string $line) use (&$responseHeaders) {
                if (str_contains($line, ':')) {
                    [$name, $value] = explode(':', $line, 2);
                    $responseHeaders[strtolower(trim($name))] = trim($value);
                }
                return strlen($line);
            },
        ]);
        if ($body !== null) {
            curl_setopt($this->curl, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
        }
        $response = curl_exec($this->curl);
        if ($response === false) {
            error_log('[supabase] ' . $method . ' ' . $path . ': ' . curl_error($this->curl));
            throw new AppError('Server data tidak bisa dihubungi. Periksa koneksi lalu coba lagi.', 503, 'server_unavailable');
        }
        $status = curl_getinfo($this->curl, CURLINFO_RESPONSE_CODE);
        return [$status, $response === '' ? null : json_decode($response, true), $responseHeaders];
    }
}
