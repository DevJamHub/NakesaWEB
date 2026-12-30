<?php
// CLASS SupabaseAuth: login memakai Supabase Auth, akun yang sama dengan database Nakesa Patient.
//
// Setelah login, Supabase memberi dua token. Keduanya disimpan di cookie HttpOnly, jadi tidak bisa dibaca
// JavaScript (termasuk skrip jahat yang berhasil menyusup ke halaman):
//   nakesa_access  → dikirim ke Supabase di setiap permintaan, berlaku sekitar 1 jam
//   nakesa_refresh → dipakai server untuk meminta token baru saat yang lama habis
//
// Masuk dengan Google, konfirmasi email, dan reset kata sandi memakai alur PKCE: server membuat kode rahasia
// (nakesa_verifier) sebelum pengguna pergi ke Google / membuka email. Link yang kembali hanya berisi kode
// sekali pakai, yang tidak berguna tanpa kode rahasia itu.

class SupabaseAuth extends Auth
{
    private const ACCESS = 'nakesa_access';
    private const REFRESH = 'nakesa_refresh';
    private const VERIFIER = 'nakesa_verifier';
    private const REMEMBER = 30 * 86400; // tetap masuk selama 30 hari sejak terakhir dipakai

    private SupabaseClient $supabase;
    private bool $restored = false;

    public function __construct(SupabaseClient $supabase)
    {
        $this->supabase = $supabase; // tidak memakai session PHP, jadi constructor induk tidak dipanggil
    }

    public function options(): array
    {
        return ['google' => LOGIN_GOOGLE, 'password_reset' => true];
    }

    /* ---------- Masuk, daftar, keluar ---------- */

    public function signIn(string $email, string $password): User
    {
        return $this->start($this->supabase->auth('POST', 'token',
            ['email' => trim($email), 'password' => $password], [['grant_type', 'password']]));
    }

    /** Mengembalikan null kalau pendaftar harus membuka link konfirmasi di emailnya dulu. */
    public function signUp(string $fullName, string $email, string $password): ?User
    {
        $new = UserRepository::checkNewAccount($fullName, $email, $password);
        $session = $this->supabase->auth('POST', 'signup', [
            'email' => $new['email'],
            'password' => $password,
            'data' => ['full_name' => $new['full_name']],
            ...$this->newChallenge(),
        ], [['redirect_to', $this->pageUrl('callback.html')]]);

        if (isset($session['access_token'])) {
            return $this->start($session);
        }
        if (($session['identities'] ?? null) === []) { // cara Supabase memberi tahu bahwa email sudah dipakai
            throw new AppError('Email ini sudah terdaftar. Silakan masuk.', 409, 'user_already_exists');
        }
        return null;
    }

    public function logout(): void
    {
        $token = $this->accessToken();
        if ($token !== null) {
            try {
                $this->supabase->auth('POST', 'logout', [], [['scope', 'local']], $token);
            } catch (AppError $error) {
                error_log('[auth] logout: ' . $error->getMessage()); // cookie tetap dihapus di bawah
            }
        }
        $this->clear();
    }

    /* ---------- Google, email konfirmasi, reset kata sandi ---------- */

    /** Alamat halaman persetujuan Google; setelah itu pengguna kembali ke html/callback.html?code=… */
    public function googleUrl(): string
    {
        return $this->supabase->authUrl('authorize', [
            'provider' => 'google',
            'redirect_to' => $this->pageUrl('callback.html'),
            ...$this->newChallenge(),
        ]);
    }

    /** Tukar ?code=… dari link email / Google dengan sesi login. */
    public function exchangeCode(string $code): User
    {
        $verifier = $_COOKIE[self::VERIFIER] ?? '';
        if ($code === '' || $verifier === '') {
            throw new AppError('Link sudah kedaluwarsa atau dibuka di browser lain. Silakan masuk lagi.', 400, 'bad_code_verifier');
        }
        $session = $this->supabase->auth('POST', 'token', ['auth_code' => $code, 'code_verifier' => $verifier], [['grant_type', 'pkce']]);
        $this->cookie(self::VERIFIER, '', 1);
        return $this->start($session);
    }

    public function sendPasswordReset(string $email): void
    {
        $this->supabase->auth('POST', 'recover', ['email' => trim($email), ...$this->newChallenge()],
            [['redirect_to', $this->pageUrl('reset-password.html')]]);
    }

    public function resendConfirmation(string $email): void
    {
        $this->supabase->auth('POST', 'resend', ['type' => 'signup', 'email' => trim($email), ...$this->newChallenge()],
            [['redirect_to', $this->pageUrl('callback.html')]]);
    }

    public function updatePassword(string $password): void
    {
        if (mb_strlen($password) < MIN_PASSWORD_LENGTH) {
            throw new AppError('Kata sandi minimal ' . MIN_PASSWORD_LENGTH . ' karakter.', 422, 'weak_password');
        }
        $this->requireUser();
        $this->supabase->auth('PUT', 'user', ['password' => $password], [], $this->accessToken());
    }

    /* ---------- Siapa yang sedang login ---------- */

    public function currentUser(): ?User
    {
        if ($this->user === null && !$this->restored) {
            $this->restored = true;
            $token = $this->accessToken() ?? $this->refresh();
            if ($token !== null) {
                $claims = $this->claims($token);
                $this->supabase->setToken($token);
                $this->user = new User(['id' => $claims['sub'], 'email' => $claims['email'] ?? '']);
            }
        }
        return $this->user;
    }

    /** Profil dari tabel profiles. Akun pasien ditolak: web ini khusus tenaga kesehatan. */
    public function profile(): array
    {
        $rows = $this->supabase->select('profiles', [['select', '*'], ['id', 'eq.' . $this->requireUser()->getId()]], 1);
        $profile = $rows[0] ?? throw new AppError('Akun tidak ditemukan. Silakan masuk lagi.', 401, 'not_signed_in');
        $this->rejectPatient($profile);
        return $this->publicProfile($profile);
    }

    public function updateProfile(array $changes): array
    {
        $clean = UserRepository::checkProfile($changes);
        if (!$clean) {
            return $this->profile();
        }
        $rows = $this->supabase->update('profiles', [['id', 'eq.' . $this->requireUser()->getId()]], $clean);
        return $this->publicProfile($rows[0] ?? throw new AppError('Akun tidak ditemukan. Silakan masuk lagi.', 401, 'not_signed_in'));
    }

    private function publicProfile(array $row): array
    {
        return array_intersect_key($row, array_flip(['id', 'full_name', 'email', 'avatar_url', 'profession', 'created_at']));
    }

    private function rejectPatient(array $profile): void
    {
        if (($profile['role'] ?? '') === 'PATIENT') {
            $this->logout();
            throw new AppError('Akun ini terdaftar sebagai pasien. Silakan masuk lewat aplikasi Nakesa Patient, '
                . 'atau daftar di sini dengan email lain.', 403, 'patient_account');
        }
    }

    /* ---------- Token ---------- */

    /** Mulai sesi dari jawaban Supabase: {access_token, refresh_token, user}. */
    private function start(array $session): User
    {
        $this->supabase->setToken($session['access_token']);
        $this->save($session);
        $this->user = new User(['id' => $session['user']['id'], 'email' => $session['user']['email'] ?? '']);
        $this->profile(); // akun pasien langsung ditolak di sini
        return $this->user;
    }

    /** Token yang masih berlaku minimal 30 detik lagi, atau null. */
    private function accessToken(): ?string
    {
        $token = $_COOKIE[self::ACCESS] ?? '';
        $claims = $token === '' ? null : $this->claims($token);
        return $claims !== null && ($claims['exp'] ?? 0) > time() + 30 ? $token : null;
    }

    /** Minta token baru memakai refresh token. null kalau sesinya sudah berakhir. */
    private function refresh(): ?string
    {
        $refresh = $_COOKIE[self::REFRESH] ?? '';
        if ($refresh === '') {
            return null;
        }
        try {
            $session = $this->supabase->auth('POST', 'token', ['refresh_token' => $refresh], [['grant_type', 'refresh_token']]);
        } catch (AppError $error) {
            if ($error->getStatus() >= 500 || $error->getStatus() === 429) {
                throw $error; // server sedang bermasalah, bukan sesi yang berakhir
            }
            $this->clear();
            return null;
        }
        $this->save($session);
        return $session['access_token'];
    }

    /**
     * Isi token (JWT) tanpa memeriksa tanda tangannya. Ini aman: isinya hanya dipakai untuk mengetahui masa
     * berlaku dan id akun, sedangkan setiap permintaan data tetap diperiksa oleh Supabase.
     */
    private function claims(string $token): ?array
    {
        $payload = explode('.', $token)[1] ?? '';
        $claims = json_decode(base64_decode(strtr($payload, '-_', '+/')) ?: '', true);
        return is_array($claims) && isset($claims['sub']) ? $claims : null;
    }

    private function save(array $session): void
    {
        $this->cookie(self::ACCESS, $session['access_token'], time() + self::REMEMBER);
        $this->cookie(self::REFRESH, $session['refresh_token'], time() + self::REMEMBER);
    }

    private function clear(): void
    {
        $this->cookie(self::ACCESS, '', 1);
        $this->cookie(self::REFRESH, '', 1);
        $this->supabase->setToken(null);
        $this->user = null;
    }

    /** @return array{code_challenge: string, code_challenge_method: string} */
    private function newChallenge(): array
    {
        $verifier = rtrim(strtr(base64_encode(random_bytes(48)), '+/', '-_'), '=');
        $this->cookie(self::VERIFIER, $verifier, time() + 86400); // link di email bisa saja baru dibuka besok
        $hash = hash('sha256', $verifier, true);
        return [
            'code_challenge' => rtrim(strtr(base64_encode($hash), '+/', '-_'), '='),
            'code_challenge_method' => 's256',
        ];
    }

    private function cookie(string $name, string $value, int $expires): void
    {
        setcookie($name, $value, [
            'expires' => $expires, 'path' => '/', 'secure' => isHttps(), 'httponly' => true, 'samesite' => 'Lax',
        ]);
        if ($expires > time()) {
            $_COOKIE[$name] = $value;
        } else {
            unset($_COOKIE[$name]);
        }
    }

    private function pageUrl(string $page): string
    {
        return siteUrl() . '/html/' . $page;
    }
}
