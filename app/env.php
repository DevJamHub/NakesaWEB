<?php
// Membaca pengaturan dari environment server (Render, Docker, hosting) atau dari file .env di folder proyek.
// File .env tidak ikut di-commit; contohnya ada di .env.example.

/** Nilai pengaturan $name, atau $default kalau tidak diisi. Environment server lebih diutamakan daripada .env. */
function env(string $name, string $default = ''): string
{
    static $file = null;
    $file ??= readEnvFile(__DIR__ . '/../.env');

    $value = getenv($name);
    if ($value === false || $value === '') {
        $value = $file[$name] ?? '';
    }
    return $value === '' ? $default : $value;
}

/** Isi file .env sebagai array. Baris kosong dan komentar (#) dilewati; tanda kutip di luar nilai dibuang. */
function readEnvFile(string $path): array
{
    if (!is_file($path)) {
        return [];
    }
    $values = [];
    foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        if (preg_match('/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/', $line, $match)) {
            $values[$match[1]] = trim($match[2], "\"'");
        }
    }
    return $values;
}
