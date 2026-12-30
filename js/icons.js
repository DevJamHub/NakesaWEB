// Ikon garis yang sama di semua halaman (img/icons.svg). Warna mengikuti warna teks (currentColor) dan
// ukurannya mengikuti ukuran huruf, jadi tidak berbeda-beda di setiap HP seperti emoji.
const SPRITE = '../img/icons.svg'; // semua halaman ada satu tingkat di bawah folder proyek (html/, php/, layanan/)

/** Markup satu ikon, misalnya icon('plus'). Ikon hanya hiasan: teks tombolnya yang dibaca pembaca layar. */
export const icon = (name, className = '') =>
  `<svg class="icon${className ? ` ${className}` : ''}" aria-hidden="true" focusable="false"><use href="${SPRITE}#${name}"></use></svg>`;
