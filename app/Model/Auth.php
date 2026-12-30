<?php
// CLASS Auth: masuk, daftar, keluar, dan "siapa yang sedang login", untuk mode demo (akun di data/users.json).
// Kalau NAKESA terhubung ke Supabase, yang dipakai adalah class turunannya, SupabaseAuth.
//
// Di luar materi Week 1–6: session PHP (session_start, $_SESSION). Setelah login, server menyimpan
// id akun di $_SESSION; browser hanya membawa cookie berisi nomor acak (bukan email atau kata sandi).

class Auth
{
    private UserRepository $users;
    protected ?User $user = null;

    public function __construct(UserRepository $users)
    {
        $this->users = $users;
        if (session_status() !== PHP_SESSION_ACTIVE) {
            // httponly: cookie tidak bisa dibaca JavaScript. samesite Lax: tidak ikut terkirim dari form situs lain.
            session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'path' => '/', 'secure' => isHttps()]);
            session_name('nakesa_session');
            session_start();
        }
    }

    /** Cek email + kata sandi, lalu login. Salah → AppError dengan kode invalid_credentials. */
    public function signIn(string $email, string $password): User
    {
        $user = $this->users->findByEmail($email);
        if ($user === null || !$user->verifyPassword($password)) {
            throw new AppError('Email atau kata sandi salah.', 401, 'invalid_credentials');
        }
        $this->login($user);
        return $user;
    }

    /** Daftar akun baru lalu langsung login. (Di Supabase bisa null: email harus dikonfirmasi dulu.) */
    public function signUp(string $fullName, string $email, string $password): ?User
    {
        $user = $this->users->register($fullName, $email, $password);
        $this->login($user);
        return $user;
    }

    private function login(User $user): void
    {
        session_regenerate_id(true); // nomor session baru setiap login
        $_SESSION['user_id'] = $user->getId();
        $this->user = $user;
    }

    public function logout(): void
    {
        $_SESSION = [];
        setcookie(session_name(), '', ['expires' => 1, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
        session_destroy();
        $this->user = null;
    }

    /** Akun yang sedang login, atau null. */
    public function currentUser(): ?User
    {
        if ($this->user === null && isset($_SESSION['user_id'])) {
            $this->user = $this->users->find($_SESSION['user_id']);
        }
        return $this->user;
    }

    /** Untuk API yang butuh login: belum login → jawaban 401. */
    public function requireUser(): User
    {
        return $this->currentUser() ?? throw new AppError('Sesi Anda sudah berakhir. Silakan masuk lagi.', 401, 'not_signed_in');
    }

    /** Profil akun yang login: {id, full_name, email, avatar_url, profession, created_at}. */
    public function profile(): array
    {
        return $this->requireUser()->toProfile();
    }

    /** Ubah nama lengkap dan/atau profesi. */
    public function updateProfile(array $changes): array
    {
        return $this->users->updateProfile($this->requireUser()->getId(), $changes)->toProfile();
    }

    /* ---------- Butuh layanan email / Google, jadi hanya ada di SupabaseAuth ---------- */

    /** Cara masuk yang tersedia, untuk menampilkan atau menyembunyikan tombolnya di halaman login. */
    public function options(): array
    {
        return ['google' => false, 'password_reset' => false];
    }

    public function googleUrl(): string
    {
        $this->unavailable();
    }

    public function exchangeCode(string $code): User
    {
        $this->unavailable();
    }

    public function sendPasswordReset(string $email): void
    {
        $this->unavailable();
    }

    public function resendConfirmation(string $email): void
    {
        $this->unavailable();
    }

    public function updatePassword(string $password): void
    {
        $this->unavailable();
    }

    private function unavailable(): never
    {
        throw new AppError('Fitur ini belum tersedia di mode demo.', 422, 'feature_unavailable');
    }
}
