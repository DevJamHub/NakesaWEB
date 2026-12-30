<?php
// CONTROLLER akun: masuk, daftar, keluar, kata sandi, dan profil (api/auth.php, api/profile.php).
// Controller tidak menyimpan data sendiri; ia meminta Model Auth (atau SupabaseAuth), lalu
// mengembalikan data yang akan dikirim sebagai JSON ke halaman (View).

class AuthController
{
    private Auth $auth;

    public function __construct(Auth $auth)
    {
        $this->auth = $auth;
    }

    /** "Apakah saya sudah login?" → {"user": {"id", "email"} atau null, "options": {"google", "password_reset"}} */
    public function status(): array
    {
        return $this->sessionUser($this->auth->currentUser()) + ['options' => $this->auth->options()];
    }

    public function login(array $body): array
    {
        return $this->sessionUser($this->auth->signIn($this->text($body, 'email'), $this->text($body, 'password')));
    }

    /** Daftar akun baru. {"user": …} = langsung login; {"user": null} = email harus dikonfirmasi dulu. */
    public function signup(array $body): array
    {
        return $this->sessionUser($this->auth->signUp(
            $this->text($body, 'full_name'), $this->text($body, 'email'), $this->text($body, 'password')));
    }

    public function logout(): array
    {
        $this->auth->logout();
        return ['user' => null];
    }

    /** Alamat halaman persetujuan Google; browser diarahkan ke sana. */
    public function googleUrl(): string
    {
        return $this->auth->googleUrl();
    }

    /** Kembali dari Google atau dari link di email: tukar kode sekali pakai dengan sesi login. */
    public function exchange(array $body): array
    {
        return $this->sessionUser($this->auth->exchangeCode($this->text($body, 'code')));
    }

    /** Jawabannya selalu sama, terdaftar atau tidak, supaya email orang lain tidak bisa dicek dari sini. */
    public function forgotPassword(array $body): array
    {
        $this->auth->sendPasswordReset($this->text($body, 'email'));
        return ['ok' => true];
    }

    public function resendConfirmation(array $body): array
    {
        $this->auth->resendConfirmation($this->text($body, 'email'));
        return ['ok' => true];
    }

    public function updatePassword(array $body): array
    {
        $this->auth->updatePassword($this->text($body, 'password'));
        return ['ok' => true];
    }

    /** Profil akun yang login: {id, full_name, email, avatar_url, profession, created_at} */
    public function profile(): array
    {
        return $this->auth->profile();
    }

    public function updateProfile(array $changes): array
    {
        return $this->auth->updateProfile($changes);
    }

    private function sessionUser(?User $user): array
    {
        return ['user' => $user ? ['id' => $user->getId(), 'email' => $user->getEmail()] : null];
    }

    private function text(array $body, string $key): string
    {
        return is_string($body[$key] ?? null) ? $body[$key] : '';
    }
}
