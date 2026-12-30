<?php
// Akun → AuthController (Model: Auth di mode demo, SupabaseAuth kalau terhubung ke Supabase).
//   GET                        → {"user": {"id", "email"} atau null, "options": {"google": true, "password_reset": true}}
//   GET  ?action=google        → pindah ke halaman masuk Google
//   POST ?action=login         body {email, password}
//   POST ?action=signup        body {full_name, email, password} → {"user": null} kalau email harus dikonfirmasi dulu
//   POST ?action=logout
//   POST ?action=exchange      body {code}      kembali dari Google / link email (html/callback.html, html/reset-password.html)
//   POST ?action=forgot        body {email}     kirim link untuk membuat kata sandi baru
//   POST ?action=resend        body {email}     kirim ulang email konfirmasi
//   POST ?action=password      body {password}  ganti kata sandi akun yang sedang login
require __DIR__ . '/../app/api.php';

$controller = new AuthController($auth);
if (method() === 'GET' && query('action') === 'google') {
    header('Location: ' . $controller->googleUrl(), true, 303);
    exit;
}
if (method() === 'GET') {
    respond($controller->status());
}
if (method() === 'POST') {
    $action = query('action');
    if ($action === 'login') {
        respond($controller->login(requestBody()));
    }
    if ($action === 'signup') {
        respond($controller->signup(requestBody()));
    }
    if ($action === 'logout') {
        respond($controller->logout());
    }
    if ($action === 'exchange') {
        respond($controller->exchange(requestBody()));
    }
    if ($action === 'forgot') {
        respond($controller->forgotPassword(requestBody()));
    }
    if ($action === 'resend') {
        respond($controller->resendConfirmation(requestBody()));
    }
    if ($action === 'password') {
        respond($controller->updatePassword(requestBody()));
    }
}
methodNotAllowed();
