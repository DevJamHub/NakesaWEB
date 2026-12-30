// Shared Tailwind CSS setup for every NAKESA page.
//
// Arah desain: warna dan huruf yang sama dengan aplikasi Nakesa Patient, dan satu ciri khas, yaitu "papan praktik"
// (.papan): panel hijau berbingkai seperti papan nama di depan praktik. Bagian lain sengaja tenang. Warna hanya
// dipakai untuk arti: status booking, stok, dan golongan obat.
//
// Load right after the Tailwind CDN script:
//   <script src="https://cdn.tailwindcss.com/3.4.17"></script>
//   <script src="../js/tailwind-setup.js"></script>
//
// 1. tailwind.config: colours (as CSS variables, so light/dark is just a variable swap), fonts, shadows.
// 2. A <style type="text/tailwindcss"> with the theme variables and the component classes that the
//    JavaScript templates reuse on every page (btn, badge, item, card, dialog…), built with @apply.
//    Page layout itself is written with utility classes directly in each HTML file.
(function () {
  var color = function (name) { return 'rgb(var(--' + name + ') / <alpha-value>)'; };
  var pair = function (name) { return { DEFAULT: color(name), soft: color(name + '-soft'), solid: color(name + '-solid') }; };

  tailwind.config = {
    darkMode: ['selector', '[data-theme="dark"]'],
    theme: {
      extend: {
        screens: { nav: '900px' }, // side menu becomes a fixed sidebar from here
        colors: {
          canvas: color('canvas'),
          sidebar: color('sidebar'),
          surface: color('surface'),
          raised: color('raised'),
          line: color('line'),
          'line-strong': color('line-strong'),
          ink: color('ink'),
          body: color('body'),
          muted: color('muted'),
          accent: color('accent'),
          'accent-ink': color('accent-ink'),
          'accent-soft': color('accent-soft'),
          papan: color('papan'),
          'papan-ink': color('papan-ink'),
          green: pair('green'),
          red: pair('red'),
          yellow: pair('yellow'),
          blue: pair('blue'),
          purple: pair('purple'),
          teal: pair('teal'),
          // Chart marks only (money in / out). Text keeps using green / red.
          'chart-in': color('chart-in'),
          'chart-out': color('chart-out'),
        },
        fontFamily: {
          sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        },
        boxShadow: {
          // Bayangan hanya untuk yang melayang (dialog, toast, menu). Kartu cukup garis tepi.
          pop: '0 2px 6px rgb(var(--shadow) / 0.08), 0 16px 40px rgb(var(--shadow) / 0.16)',
        },
      },
    },
  };

  var style = document.createElement('style');
  style.type = 'text/tailwindcss';
  style.textContent = String.raw`
/* Plus Jakarta Sans (Tokotype), huruf rancangan Indonesia. Disimpan di repo, jadi tidak bergantung pada Google Fonts. */
@font-face {
  font-family: 'Plus Jakarta Sans'; font-weight: 200 800; font-style: normal; font-display: swap;
  src: url('../fonts/plus-jakarta-sans.woff2') format('woff2');
}

/* ---------- Theme variables (R G B) ---------- */
:root {
  --canvas: 250 249 245;  --sidebar: 255 255 255; --surface: 255 255 255; --raised: 240 238 230;
  --line: 232 230 220;    --line-strong: 212 208 195;
  --ink: 20 20 19;        --body: 61 57 41;       --muted: 107 105 98;
  --accent: 184 85 47;    --accent-ink: 154 66 34; --accent-soft: 251 236 228; --shadow: 58 28 14;
  --papan: 138 54 29;     --papan-ink: 253 238 228;
  --green: 21 128 61;     --green-soft: 232 246 236; --green-solid: 21 128 61;
  --red: 180 35 24;       --red-soft: 253 236 234;   --red-solid: 180 35 24;
  --yellow: 138 91 12;    --yellow-soft: 251 243 219; --yellow-solid: 203 145 47;
  --blue: 29 95 180;      --blue-soft: 232 240 251;  --blue-solid: 29 95 180;
  --purple: 109 76 160;   --purple-soft: 243 238 250; --purple-solid: 109 76 160;
  --teal: 15 118 110;     --teal-soft: 230 244 241;  --teal-solid: 15 118 110;
  /* Chart bars: a step of our green/red with enough chroma and lightness difference
     to stay distinguishable for colour-blind readers (checked for light and dark). */
  --chart-in: 52 131 91;  --chart-out: 211 59 57;
  --side-width: 260px;
  color-scheme: light;
}
/* Screen only: printed pages always use the light colours (dark text on white paper). */
@media screen { :root[data-theme='dark'] {
  --canvas: 38 38 36;     --sidebar: 31 30 29;    --surface: 48 48 46;   --raised: 58 57 54;
  --line: 64 63 58;       --line-strong: 84 83 76;
  --ink: 250 249 245;     --body: 222 220 209;    --muted: 172 169 160;
  --accent: 184 85 47;    --accent-ink: 240 160 130; --accent-soft: 78 45 32; --shadow: 0 0 0;
  --papan: 104 42 23;     --papan-ink: 253 238 228;
  --green: 104 205 138;   --green-soft: 22 56 36;
  --red: 248 138 126;     --red-soft: 74 30 26;
  --yellow: 240 184 96;   --yellow-soft: 66 44 16;
  --blue: 128 179 245;    --blue-soft: 22 44 74;
  --purple: 190 160 235;  --purple-soft: 48 36 70;
  --teal: 94 206 192;     --teal-soft: 20 54 50;
  --chart-in: 84 172 120; --chart-out: 240 87 79;
  color-scheme: dark;
} }

@keyframes popup-in { from { opacity: 0; transform: translateY(14px) scale(0.97); } }
@keyframes popup-out { to { opacity: 0; transform: translateY(12px) scale(0.98); } }
@keyframes sheet-in { from { transform: translateY(100%); } }
@keyframes sheet-out { to { transform: translateY(100%); } }
@keyframes fade-in { from { opacity: 0; } }
@keyframes fade-out { to { opacity: 0; } }
@keyframes pulse-ring { to { transform: scale(2.8); opacity: 0; } }
@keyframes bump { 50% { transform: scale(1.2); } }
@keyframes pop { from { transform: scale(0.4); opacity: 0; } }
@keyframes toast-in { from { opacity: 0; transform: translate(-50%, 16px); } }
@keyframes theme-spin { from { transform: rotate(-180deg) scale(0.4); opacity: 0; } }
@keyframes twinkle { to { opacity: 0.35; } }
@keyframes shimmer { to { background-position: -200% 0; } }

@layer base {
  html { -webkit-text-size-adjust: 100%; }
  body { @apply min-h-screen bg-canvas font-sans text-base leading-[1.6] text-body antialiased; }
  h1, h2, h3 { @apply font-bold text-ink; text-wrap: balance; }
  h1 { @apply text-[1.65rem] leading-[1.2] tracking-[-0.02em]; }
  h2 { @apply text-[1.15rem] leading-snug tracking-[-0.01em]; }
  h3 { @apply text-base leading-snug; }
  a { @apply text-accent-ink; }
  [hidden] { display: none !important; }
  ::selection { background: rgb(var(--accent) / 0.22); }
  :focus-visible { @apply outline-none ring-2 ring-accent/60 ring-offset-2 ring-offset-canvas; }
  summary { @apply cursor-pointer; }
  .icon { @apply inline-block h-[1.2em] w-[1.2em] shrink-0 align-[-0.22em]; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
}

@layer components {
  /* ---------- Loading ---------- */
  .app-loader, .page-loader { @apply grid min-h-screen place-items-center p-4; }
  .spinner { @apply h-9 w-9 animate-spin rounded-full border-[3px] border-line border-t-accent; }

  /* ---------- Header ---------- */
  .app-header { @apply sticky top-0 z-20 border-b border-line bg-surface; }
  .app-header-inner { @apply mx-auto flex max-w-[1120px] items-center gap-2 px-4 py-2 nav:px-10; }
  .icon-btn, .menu-btn {
    @apply relative grid h-10 w-10 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border-0 bg-transparent text-lg text-muted transition hover:bg-ink/5 hover:text-ink active:scale-90;
  }
  .theme-icon { @apply inline-block transition-transform duration-300; }
  .theme-toggle:hover .theme-icon { transform: rotate(-20deg) scale(1.1); }
  .theme-toggle.is-spinning .theme-icon { animation: theme-spin 0.5s ease; }
  .theme-fab { @apply fixed right-3 top-3 z-30 border border-line bg-surface; }
  .app-brand { @apply flex min-w-0 flex-1 items-center gap-2.5 text-inherit no-underline; }
  .app-brand-icon { @apply grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-xl; }
  .app-brand-text { @apply grid min-w-0 leading-tight; }
  .app-brand-text strong { @apply truncate text-[15px] font-bold text-ink; }
  .app-brand-text small { @apply truncate text-[13px] text-muted; }
  .open-pill { @apply inline-flex shrink-0 items-center gap-1.5 rounded-full bg-red-soft px-2.5 py-1 text-xs font-semibold text-red; }
  .open-pill.is-open { @apply bg-green-soft text-green; }
  .live-dot { @apply relative h-2 w-2 shrink-0 rounded-full bg-current; }
  .is-open .live-dot::after { content: ''; @apply absolute inset-0 rounded-full bg-current; animation: pulse-ring 1.8s ease-out infinite; }

  /* ---------- Side menu ---------- */
  /* Laptop: menu tetap di kiri. HP: laci yang dibuka dari "Menu" di navigasi bawah. */
  .app-nav {
    @apply fixed inset-y-0 left-0 z-40 flex w-[min(280px,84vw)] -translate-x-full flex-col overflow-y-auto overflow-x-hidden border-r border-line bg-sidebar px-3 pb-3 pt-3;
    transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1), width 0.2s ease;
  }
  body.nav-open .app-nav { @apply translate-x-0 shadow-pop; }
  .nav-backdrop { @apply pointer-events-none fixed inset-0 z-[35] bg-black/40 opacity-0 transition-opacity duration-300; }
  body.nav-open .nav-backdrop { @apply pointer-events-auto opacity-100; }
  body.nav-open { @apply overflow-hidden; }
  .side-head { @apply mb-3 flex items-center justify-between gap-2 px-1 pb-2 pt-1; }
  .side-logo { @apply flex min-w-0 items-center gap-2.5 text-inherit no-underline; }
  .side-logo-mark, .brand-mark { @apply grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-papan text-papan-ink; box-shadow: inset 0 0 0 1.5px rgb(var(--papan)), inset 0 0 0 2.5px rgb(var(--papan-ink) / 0.55); }
  .side-logo-text { @apply text-[1.05rem] font-extrabold tracking-[-0.01em] text-ink; }
  .side-close { @apply grid h-9 w-9 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-lg text-muted hover:bg-ink/5; }
  .side-menu { @apply grid gap-4; }
  .side-label { @apply px-3 pb-1 text-[13px] font-semibold text-muted; }
  .side-links { @apply grid gap-0.5; }
  .nav-link { @apply relative flex min-h-[46px] items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-body no-underline transition-colors hover:bg-raised hover:text-ink; }
  .nav-link .icon { @apply h-5 w-5 text-muted; }
  .nav-link.is-active { @apply bg-accent-soft font-bold text-accent-ink; }
  .nav-link.is-active .icon { @apply text-accent-ink; }
  .nav-label { @apply truncate; }
  .nav-badge { @apply ml-auto grid h-[22px] min-w-[22px] place-items-center rounded-full bg-red-solid px-1.5 text-xs font-bold text-white; font-variant-numeric: tabular-nums; }
  /* Name tooltip beside the icons-only sidebar. */
  .nav-tip {
    @apply pointer-events-none fixed left-0 top-0 z-50 flex items-center gap-2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-[13.5px] font-semibold text-canvas opacity-0 shadow-pop;
    transform: translate(0, -50%);
    transition: opacity 0.12s ease;
  }
  .nav-tip.is-on { @apply opacity-100; }
  .nav-tip-badge { @apply grid h-5 min-w-[20px] place-items-center rounded-full bg-red-solid px-1.5 text-xs text-white; }
  .side-foot { @apply mt-auto grid gap-3 pt-5; }
  .side-share { @apply grid gap-2.5 rounded-xl bg-raised p-3.5; }
  .side-share-title { @apply text-sm font-bold text-ink; }
  .side-share-text { @apply text-[13px] leading-snug text-muted; }
  .side-share-actions { @apply flex gap-2; }
  .side-share-actions .btn { @apply flex-1; }
  .side-profile { @apply flex items-center gap-2.5 border-t border-line pt-3; }
  .side-avatar { @apply grid h-10 w-10 shrink-0 place-items-center rounded-lg text-xl; background: color-mix(in srgb, var(--profession-color) 16%, transparent); }
  .side-profile-text { @apply grid min-w-0 flex-1 leading-tight; }
  .side-profile-text strong { @apply truncate text-sm font-semibold text-ink; }
  .side-profile-text small { @apply truncate text-xs text-muted; }
  .side-signout { @apply grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-lg text-muted transition-colors hover:bg-red-soft hover:text-red; }

  /* Navigasi bawah (HP): empat halaman yang paling sering dibuka + Menu, dalam jangkauan jempol. */
  .tab-bar { @apply fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface nav:hidden; padding-bottom: env(safe-area-inset-bottom); }
  .tab-link { @apply relative grid min-h-[58px] cursor-pointer content-center justify-items-center gap-1 border-0 bg-transparent px-1 font-sans text-[11.5px] font-semibold leading-none text-muted no-underline; }
  .tab-link .icon { @apply h-[22px] w-[22px]; }
  .tab-link.is-active { @apply text-accent-ink; }
  .tab-link.is-active::before { content: ''; @apply absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-accent; }
  .tab-link .nav-badge { @apply absolute left-1/2 top-1.5 ml-1.5 h-[18px] min-w-[18px] text-[11px]; }

  /* ---------- Papan praktik: ciri khas NAKESA ---------- */
  /* Papan nama seperti di depan praktik: bidang hijau tua dengan garis bingkai di dalamnya. Isinya selalu sama:
     nama praktik, siapa yang praktik, nomor SIP, dan jam buka. */
  .papan { @apply relative rounded-2xl bg-papan p-6 text-papan-ink; }
  .papan::before { content: ''; @apply pointer-events-none absolute inset-[7px] rounded-[11px] border-2; border-color: rgb(var(--papan-ink) / 0.35); }
  .papan > * { @apply relative; }
  .papan h1, .papan h2, .papan strong { @apply text-white; }
  .papan-name { @apply text-[1.6rem] font-extrabold leading-[1.15] tracking-[-0.02em] text-white sm:text-[1.9rem]; text-wrap: balance; }
  .papan-line { @apply text-[15px] leading-snug; color: rgb(var(--papan-ink) / 0.88); }
  .papan-sip { @apply text-[13px] font-medium; color: rgb(var(--papan-ink) / 0.72); font-variant-numeric: tabular-nums; }
  .papan-rule { @apply my-3.5 h-0 border-0 border-t; border-color: rgb(var(--papan-ink) / 0.28); }
  .papan .open-pill { @apply bg-white/15 text-white; }
  .papan .open-pill.is-open { @apply bg-white text-green-solid; }
  .papan :focus-visible { --tw-ring-color: #fff; --tw-ring-offset-color: rgb(var(--papan)); }

  /* ---------- Kepala halaman ---------- */
  .page-head { @apply mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3; }
  .page-head p { @apply mt-0.5 text-[15px] text-muted; }
  .page-actions { @apply flex flex-wrap gap-2; }

  .app-main { @apply mx-auto max-w-[1120px] px-4 pb-28 pt-5 nav:px-10 nav:pb-16 nav:pt-8; }
  /* ---------- Cards, lists (Notion blocks) ---------- */
  .card { @apply min-w-0 rounded-2xl border border-line bg-surface p-5; }
  .stack { @apply grid gap-4; }
  .stack-sm { @apply grid gap-2; }
  .row { @apply flex flex-wrap items-center gap-2.5; }
  .row-between { @apply flex items-center justify-between gap-2.5; }
  .section { @apply mt-10; }
  .section > h2 { @apply mb-3; }
  /* Daftar seperti buku register: satu panel, baris dipisah garis tipis. */
  .list { @apply grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-line bg-surface; }
  .list:empty { @apply hidden; }
  .item { @apply relative grid gap-3 border-t border-line bg-surface px-4 py-3.5 first:border-t-0 sm:px-5; }
  .list > .empty-state { @apply rounded-none border-0; }
  .item-main { @apply flex items-start justify-between gap-2.5; }
  .item-title { @apply break-words text-base font-bold text-ink; }
  .item-sub { @apply break-words text-sm text-muted; }
  .item-actions { @apply flex flex-wrap gap-2; }
  .item-button { @apply block min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-left font-sans text-inherit; }
  .item-clickable { @apply w-full cursor-pointer overflow-hidden text-left font-sans text-inherit transition-colors hover:bg-raised/60; }
  .group-label { @apply mb-2 mt-6 text-[15px] font-bold text-ink first:mt-0; }
  .group-label small { @apply ml-1.5 text-sm font-medium text-muted; }
  /* Baris booking seperti buku janji: jam di kiri, pasien di tengah, tombol di kanan (HP: di bawah). */
  .bk-item, .item.bk-item:has(> .item-actions) { @apply grid grid-cols-[50px_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:grid-cols-[56px_minmax(0,1fr)_auto]; }
  .bk-time { @apply m-0 pt-px text-muted; font-variant-numeric: tabular-nums; }
  .bk-time strong { @apply block text-[17px] font-extrabold leading-tight tracking-[-0.01em] text-ink; }
  .bk-time span { @apply block text-[13px] leading-snug; }
  .bk-note { @apply mt-1 break-words text-[15px] text-ink; }
  .bk-item > .item-actions { @apply col-span-2 justify-end sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:max-w-[330px]; }
  .empty-state { @apply grid justify-items-center gap-2.5 px-5 py-9 text-center; }
  .empty-icon { @apply grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-2xl text-accent-ink; }

  /* ---------- Stats (Notion gallery cards) ---------- */
  .stats { @apply grid grid-cols-2 gap-3 md:grid-cols-4; }
  .stat { @apply relative flex flex-col gap-1 overflow-hidden rounded-2xl border border-line bg-surface p-4 text-inherit no-underline; }
  a.stat, button.stat { @apply cursor-pointer text-left font-sans transition-colors hover:border-accent; }
  .stat-icon { @apply mb-1 text-xl text-accent-ink; }
  .stat-label { @apply text-sm text-muted; }
  .stat-value { @apply break-words text-[1.5rem] font-extrabold leading-tight tracking-[-0.02em] text-ink; font-variant-numeric: tabular-nums; }

  /* ---------- Tags (Notion select colours) ---------- */
  .badge { @apply inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-semibold leading-none; }
  .badge-green { @apply bg-green-soft text-green; }
  .badge-red { @apply bg-red-soft text-red; }
  .badge-orange { @apply bg-yellow-soft text-yellow; }
  .badge-blue { @apply bg-blue-soft text-blue; }
  .badge-gray { @apply bg-ink/[0.07] text-muted; }
  .badge-purple { @apply bg-purple-soft text-purple; }

  /* ---------- Buttons ---------- */
  .btn {
    @apply relative inline-flex min-h-[46px] cursor-pointer select-none items-center justify-center gap-2 overflow-hidden rounded-lg border border-transparent px-4 font-sans text-[15px] font-semibold no-underline transition active:scale-[0.98] disabled:cursor-wait disabled:opacity-60;
  }
  .btn-primary { @apply bg-accent text-white hover:bg-accent-ink; }
  [data-theme='dark'] .btn-primary { @apply hover:bg-accent hover:brightness-125; }
  .btn-ghost, .btn-secondary, .btn-google { @apply border-line-strong bg-surface text-ink hover:bg-raised; }
  .btn-apple { @apply bg-ink text-canvas hover:opacity-90; }
  .btn-success { @apply bg-green-solid text-white hover:brightness-110; }
  .btn-danger { @apply bg-red-solid text-white hover:brightness-110; }
  .btn-danger-ghost { @apply border-transparent bg-transparent text-red hover:bg-red-soft; }
  /* WhatsApp: hijau hanya di ikonnya, supaya tidak bersaing dengan tombol utama di baris yang sama. */
  .btn-wa { @apply border-line-strong bg-surface text-ink hover:bg-raised; }
  .btn-wa .icon { color: #1f9d55; }
  .btn-small { @apply min-h-[36px] rounded-md px-3 text-sm; }
  .btn-block { @apply w-full; }
  .btn-big { @apply min-h-[54px] rounded-xl text-base; }
  .btn-icon { @apply inline-flex; }
  .btn-spinner { @apply hidden h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent; }
  .is-loading .btn-spinner { @apply inline-block; }
  .is-loading .btn-icon { @apply hidden; }

  /* ---------- Open / closed switch ---------- */
  .switch { @apply flex cursor-pointer items-center justify-between gap-3.5; }
  .switch input { @apply pointer-events-none absolute opacity-0; }
  .switch-track { @apply relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors; }
  .switch-track::after { content: ''; @apply absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow; transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1); }
  .switch input:checked + .switch-track { @apply bg-green-solid; }
  .switch input:checked + .switch-track::after { transform: translateX(20px); }
  .switch input:focus-visible + .switch-track { @apply ring-2 ring-accent/60 ring-offset-2 ring-offset-surface; }

  /* ---------- Forms ---------- */
  .field { @apply grid gap-1.5; }
  .field > label, .field-label { @apply text-sm font-semibold text-ink; }
  .field-hint { @apply text-[13px] text-muted; }
  .field-error { @apply text-[13px] font-medium text-red; }
  .field-control { @apply relative; }
  .input {
    @apply min-h-[46px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 font-sans text-base text-body transition placeholder:text-muted/70 hover:border-muted/50 focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15;
  }
  input.input[type='date'], input.input[type='time'], select.input { @apply h-[46px]; } /* tinggi sama dengan isian lain di semua browser */
  textarea.input { @apply min-h-[88px] resize-y; }
  .input-money { @apply text-2xl font-bold; font-variant-numeric: tabular-nums; }
  .has-toggle .input { @apply pr-20; }
  .field-toggle { @apply absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md border-0 bg-transparent px-2.5 py-1.5 font-sans text-sm font-semibold text-accent-ink hover:bg-ink/5; }
  .field-invalid .input { @apply border-red focus:ring-red/15; }
  .search { @apply relative; }
  .search .input { @apply pl-11; }
  .search::before { content: ''; @apply pointer-events-none absolute left-3.5 top-1/2 z-[1] h-[18px] w-[18px] -translate-y-1/2 bg-muted; mask: url('../img/search.svg') center / contain no-repeat; -webkit-mask: url('../img/search.svg') center / contain no-repeat; }
  .two-cols { @apply grid grid-cols-2 gap-3; }
  .two-cols > .btn-big { @apply whitespace-nowrap px-2 max-sm:text-[14.5px]; }
  .choices { @apply flex flex-wrap gap-2; }
  .choice { @apply relative; }
  .choice input { @apply pointer-events-none absolute opacity-0; }
  .choice span { @apply inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 text-sm font-medium transition hover:bg-raised; }
  .choice input:checked + span { @apply border-accent bg-accent/10 text-accent-ink; }
  .choice input:focus-visible + span { @apply ring-2 ring-accent/60; }
  .segmented { @apply grid grid-cols-2 gap-2; }
  .segmented .choice span { @apply min-h-[50px] w-full justify-center rounded-lg text-base; }
  .segmented .choice-in input:checked + span { @apply border-green bg-green-soft text-green; }
  .segmented .choice-out input:checked + span { @apply border-red bg-red-soft text-red; }
  .form-error, .alert { @apply rounded-lg px-4 py-3 text-[14.5px]; }
  .form-error, .alert-error { @apply bg-red-soft text-red; }
  .alert-success { @apply bg-green-soft text-green; }
  .alert-info { @apply bg-blue-soft text-blue; }
  /* ---------- Masuk, daftar, kata sandi ---------- */
  .auth { @apply min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]; }
  .auth-board { @apply m-4 hidden flex-col justify-between rounded-[22px] p-12 lg:flex; }
  .auth-board.papan::before { @apply inset-3 rounded-[14px]; }
  .auth-board-brand { @apply flex items-center gap-2.5 text-lg font-extrabold tracking-[-0.01em] text-white; }
  .auth-board-title { @apply max-w-[13ch] text-[2.9rem] font-extrabold leading-[1.06] tracking-[-0.03em] text-white; }
  .auth-board .papan-line { @apply max-w-[42ch] text-[17px]; }
  .auth-main { @apply flex min-h-screen flex-col items-center px-5 pb-12 pt-16 sm:justify-center lg:min-h-0; }
  .auth-box { @apply grid w-full max-w-[400px] gap-8; }
  .auth-brand { @apply flex items-center gap-2.5 text-lg font-extrabold tracking-[-0.01em] text-ink no-underline lg:hidden; }
  .auth-note { @apply rounded-lg bg-raised px-3.5 py-2.5 text-sm text-body; }
  .divider { @apply flex items-center gap-3 text-sm text-muted; }
  .divider::before, .divider::after { content: ''; @apply h-px flex-1 bg-line; }

  /* ---------- Dialogs / pop-ups ---------- */
  dialog { @apply max-h-[92vh] w-[min(560px,100%)] rounded-2xl border border-line bg-surface p-0 text-body shadow-pop; }
  dialog::backdrop { background: rgb(0 0 0 / 0.4); backdrop-filter: blur(2px); }
  dialog[open] { animation: popup-in 0.24s cubic-bezier(0.2, 0.9, 0.3, 1.1); }
  dialog[open]::backdrop { animation: fade-in 0.2s ease-out; }
  dialog.is-closing { animation: popup-out 0.18s ease-in forwards; }
  dialog.is-closing::backdrop { animation: fade-out 0.18s ease-in forwards; }
  dialog.popup-center { @apply w-[min(420px,calc(100%-32px))]; }
  .popup-body, .dialog-form { @apply grid gap-4 px-5 pt-5; padding-bottom: calc(20px + env(safe-area-inset-bottom)); }
  .popup-actions, .dialog-actions { @apply mt-1 grid gap-2.5; }
  .dialog-head { @apply flex items-center justify-between gap-2.5; }
  .dialog-close { @apply grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink; }
  .confirm-body { @apply justify-items-center text-center; }
  .confirm-body .two-cols { @apply mt-1 w-full; }
  .confirm-icon { @apply grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-2xl text-accent-ink; }
  .confirm-icon.is-danger { @apply bg-red-soft text-red; }
  .profile-head { @apply flex items-center gap-3.5; }
  .avatar { @apply grid h-14 w-14 shrink-0 place-items-center rounded-full bg-accent-soft text-xl font-bold text-accent-ink; }
  .detail-list { @apply m-0 grid; }
  .detail-list div { @apply flex justify-between gap-3.5 border-t border-line py-2.5; }
  .detail-list dt { @apply text-sm text-muted; }
  .detail-list dd { @apply m-0 break-words text-right font-medium text-ink; }
  .detail-heading { @apply mb-2 text-base; }
  .note-box { @apply whitespace-pre-line break-words rounded-lg bg-raised px-3.5 py-3; }
  /* Baris pilihan di dalam pop-up (menu "Pilihan lain"). */
  .menu-row { @apply flex min-h-[56px] w-full cursor-pointer items-center gap-3.5 rounded-xl border-0 bg-transparent px-3 py-2 text-left font-sans text-body no-underline transition-colors hover:bg-raised; }
  .menu-row .icon { @apply h-[22px] w-[22px] text-accent-ink; }
  .menu-row strong { @apply block text-[15.5px] font-semibold leading-snug text-ink; }
  .menu-row small { @apply block text-[13.5px] leading-snug text-muted; }
  .mini-row { @apply flex items-center justify-between gap-2.5 border-t border-line py-2.5 first:border-t-0; }
  .preview-line { @apply min-h-[1.5em] font-semibold text-green; }

  /* ---------- Tabs (Notion view tabs) & filter chips ---------- */
  .tabs { @apply mb-4 flex gap-1 overflow-x-auto border-b border-line; }
  .tabs button { @apply -mb-px min-h-[44px] cursor-pointer whitespace-nowrap border-0 border-b-2 border-solid border-transparent bg-transparent px-3 font-sans text-[15px] font-semibold text-muted transition-colors hover:text-ink; }
  .tabs button[aria-selected='true'] { @apply border-accent text-accent-ink; }
  .filter-chips { @apply mb-4 flex gap-2 overflow-x-auto pb-1; }
  .chip { @apply relative inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full border border-line-strong bg-surface px-3.5 font-sans text-sm font-medium text-body transition hover:bg-raised; }
  .chip[aria-pressed='true'] { @apply border-accent bg-accent-soft text-accent-ink hover:bg-accent-soft; }
  .chip-count { @apply rounded-full px-1.5 text-xs; background: rgb(var(--muted) / 0.18); }

  .bump { animation: bump 0.35s ease; }
  .dirty-note { @apply mt-3 rounded-lg bg-yellow-soft px-3.5 py-2.5 text-sm font-semibold text-yellow; }

  /* ---------- Toast ---------- */
  .toast { @apply fixed bottom-[calc(74px+env(safe-area-inset-bottom))] left-1/2 z-[100] w-max max-w-[calc(100%-32px)] -translate-x-1/2 rounded-xl px-4 py-3 text-[15px] font-semibold shadow-pop; animation: toast-in 0.3s ease-out; }
  .toast-success { @apply bg-ink text-canvas; }
  .toast-error { @apply bg-red-solid text-white; }

  .link-box { @apply block break-all rounded-lg border border-dashed border-line-strong bg-raised px-3.5 py-3 font-mono text-sm text-ink; }

  /* ---------- Onboarding ---------- */
  .onboard { @apply mx-auto max-w-[620px] px-4 pb-12 pt-16; }
  .steps { @apply mb-5 flex gap-1.5; }
  .steps span { @apply h-1.5 flex-1 rounded-full bg-line transition-colors duration-300; }
  .steps span.is-done { @apply bg-accent; }
  .tiles { @apply grid grid-cols-2 gap-2.5 sm:grid-cols-3; }
  .tile { @apply relative; }
  .tile input { @apply pointer-events-none absolute opacity-0; }
  .tile span { @apply grid min-h-[104px] cursor-pointer justify-items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-2 py-4 text-center font-semibold text-ink transition-colors hover:border-accent; }
  .tile span b { @apply text-3xl font-normal leading-none; }
  .tile input:checked + span { @apply border-accent bg-accent/10 text-accent-ink; }
  .tile input:focus-visible + span { @apply ring-2 ring-accent/60; }

  /* ---------- Schedule editor ---------- */
  .day-row { @apply grid gap-2.5 border-t border-line py-3.5 first:border-t-0 first:pt-0; }
  .session { @apply grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2; }
  .session .input { @apply min-h-[42px] px-2.5 py-2; }
  .session-remove { @apply grid h-9 w-9 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-red hover:bg-red-soft; }

  /* ---------- Public booking page ---------- */
  .public { @apply mx-auto grid max-w-[620px] gap-4 px-4 pb-12 pt-16; }
  .hours { @apply w-full border-collapse text-[15px]; }
  .hours td { @apply border-t border-line py-2 align-top; }
  .hours td:last-child { @apply text-right; }
  .hours tr.is-today td { @apply font-semibold text-accent-ink; }
  .success-icon { @apply grid h-16 w-16 place-items-center rounded-full bg-green-soft text-3xl text-green; animation: pop 0.35s ease; }

  /* ---------- Stock stepper ---------- */
  .stepper { @apply inline-flex items-center overflow-hidden rounded-lg border border-line-strong bg-surface; }
  .stepper button { @apply h-10 w-11 cursor-pointer border-0 bg-raised font-sans text-xl font-semibold text-ink transition-colors hover:bg-accent/10 hover:text-accent-ink disabled:cursor-default disabled:opacity-40; }
  .stepper strong { @apply inline-block min-w-[64px] text-center text-base text-ink; font-variant-numeric: tabular-nums; }

  /* ---------- Beranda (dashboard) ---------- */
  /* Papan praktik di Beranda: status buka / tutup dan jam hari ini. */
  .dash-top { @apply grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]; }
  .dash-board { @apply grid content-between gap-5; }
  .dash-status { @apply rounded-xl bg-white/10 px-4 py-3; }
  .dash-status-title { @apply block text-base font-bold text-white; }
  .dash-status-hint { @apply mt-0.5 block text-[13.5px] leading-snug; color: rgb(var(--papan-ink) / 0.82); }
  .dash-status .switch-track { @apply bg-white/30; }
  .dash-status.is-open .switch-track { background: #34c779; }
  .dash-status.is-nudge { box-shadow: inset 0 0 0 2px rgb(var(--papan-ink) / 0.6); }

  /* Yang perlu ditangani, paling mendesak di atas. */
  .todo { @apply flex flex-col rounded-2xl border border-line bg-surface p-2; }
  .todo h2 { @apply px-3 pb-1 pt-2.5; }
  .todo-row { @apply flex min-h-[58px] w-full cursor-pointer items-center gap-3 rounded-xl border-0 bg-transparent px-3 py-2 text-left font-sans text-body no-underline transition-colors hover:bg-raised; }
  .todo-count { @apply grid h-9 min-w-[36px] shrink-0 place-items-center rounded-lg bg-accent-soft px-1.5 text-base font-extrabold text-accent-ink; font-variant-numeric: tabular-nums; }
  .todo-row.is-urgent .todo-count { @apply bg-red-solid text-white; }
  .todo-row.is-warn .todo-count { @apply bg-yellow-soft text-yellow; }
  .todo-row strong { @apply block text-[15px] font-semibold leading-snug text-ink; }
  .todo-row small { @apply block text-[13px] leading-snug text-muted; }
  .todo-row > .icon { @apply ml-auto text-muted; }
  .todo-empty { @apply grid flex-1 content-center justify-items-center gap-1.5 px-6 py-8 text-center text-[15px] text-muted; }
  .todo-empty .icon { @apply h-7 w-7 text-green; }

  .dash-section-head { @apply mb-3 flex items-start justify-between gap-3; }
  .dash-link { @apply -mr-2 inline-flex min-h-[36px] shrink-0 items-center rounded-lg px-2 text-sm font-semibold no-underline transition-colors hover:bg-accent-soft; }

  /* Tones are still used by list tiles (js/practice-utils.js, html/medicines.html). */
  .tone-accent { --tone: var(--accent-ink); }
  .tone-green { --tone: var(--green); }
  .tone-blue { --tone: var(--blue); }
  .tone-yellow { --tone: var(--yellow); }
  .tone-red { --tone: var(--red); }
  .tone-purple { --tone: var(--purple); }
  .tone-teal { --tone: var(--teal); }

  /* Angka hari ini: satu panel dengan pemisah, bukan empat kartu terpisah. */
  .dash-stats { @apply grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-surface; }
  .dash-stat { @apply grid content-start gap-0.5 border-line p-4 text-left font-sans text-inherit no-underline transition-colors hover:bg-raised/60 sm:px-5; }
  .dash-stat:nth-child(even) { @apply border-l; }
  .dash-stat:nth-child(n + 3) { @apply border-t; }
  .dash-stat-label { @apply text-sm text-muted; }
  .dash-stat-value { @apply break-words font-extrabold leading-tight tracking-[-0.02em] text-ink; font-size: clamp(1.2rem, 4.6vw, 1.6rem); font-variant-numeric: tabular-nums; }
  .dash-stat-note { @apply min-h-[1.2em] text-[13px] font-medium leading-snug text-muted; }
  .dash-stat-note.is-up { @apply text-green; }
  .dash-stat-note.is-down { @apply text-red; }

  .dash-quick-grid { @apply grid grid-cols-2 gap-2.5 lg:grid-cols-4; }
  .dash-quick { @apply flex min-h-[56px] items-center gap-2.5 rounded-xl border border-line-strong bg-surface px-3 text-[14.5px] sm:gap-3 sm:px-3.5 sm:text-[15px] font-semibold text-ink no-underline transition-colors hover:border-accent hover:bg-accent-soft; }
  .dash-quick .icon { @apply h-5 w-5 text-accent-ink; }

  .dash-panel { @apply p-5; }

  /* Today's patients as a timeline, with a "Sekarang" line at the current time. */
  .timeline { @apply relative m-0 grid list-none p-0; }
  .tl-item { @apply relative grid grid-cols-[52px_minmax(0,1fr)] items-start gap-3 border-t border-line py-3 first:border-t-0; }
  .tl-now + .tl-item { @apply border-t-0; }
  .tl-time { @apply pt-0.5 text-[15px] font-bold text-ink; font-variant-numeric: tabular-nums; }
  .tl-card { @apply flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5; }
  .tl-item[data-status='selesai'] .tl-name, .tl-item[data-status='selesai'] .tl-time { @apply font-medium text-muted; }
  .tl-open { @apply min-w-[150px] flex-1 cursor-pointer border-0 bg-transparent p-0 text-left font-sans text-inherit; }
  .tl-name { @apply block break-words font-bold text-ink; }
  .tl-open:hover .tl-name { @apply text-accent-ink; }
  .tl-sub { @apply block break-words text-sm text-muted; }
  .tl-side { @apply flex flex-wrap items-center gap-2; }
  .tl-now { @apply flex items-center gap-2 py-0.5 text-[13px] font-bold text-accent-ink; }
  .tl-now::before { content: ''; @apply h-2 w-2 rounded-full bg-accent-ink; }
  .tl-now::after { content: ''; @apply h-px flex-1 bg-accent-ink/50; }
  .skeleton { @apply rounded-xl; background: linear-gradient(90deg, rgb(var(--raised)) 0%, rgb(var(--line)) 50%, rgb(var(--raised)) 100%) 0 0 / 200% 100%; animation: shimmer 1.4s linear infinite; }

  /* Income of the last 7 days: one column per day, tap a column to read its numbers. */
  .week-readout { @apply min-h-[52px]; }
  .week-readout strong { @apply block text-[1.45rem] font-extrabold leading-tight tracking-[-0.02em] text-ink; font-variant-numeric: tabular-nums; }
  .week-readout span { @apply text-sm text-muted; }
  .week-chart { @apply relative mt-3 h-48; }
  .week-lines { @apply pointer-events-none absolute inset-x-0 bottom-[1.625rem] top-5 flex flex-col justify-between; }
  .week-lines span { @apply relative block border-t border-line; }
  .week-lines span:last-child { @apply border-line-strong; }
  .week-lines span::before { content: attr(data-label); @apply absolute -top-2 left-0 bg-surface pr-1 text-[11px] leading-none text-muted; font-variant-numeric: tabular-nums; }
  .week-bars { @apply relative ml-10 grid h-full grid-cols-7; }
  .week-col { @apply flex h-full cursor-pointer flex-col rounded-lg border-0 bg-transparent p-0 font-sans transition-colors hover:bg-ink/[0.04]; }
  .week-plot { --h: 0; @apply relative mt-5 flex-1; }
  .week-bar {
    @apply absolute bottom-0 left-1/2 w-[min(24px,62%)] -translate-x-1/2 rounded-t-[4px];
    height: max(3px, calc(100% * var(--h)));
    background: rgb(var(--accent) / 0.3);
    transition: height 0.8s cubic-bezier(0.2, 0.8, 0.2, 1), background-color 0.2s ease;
  }
  .week-col:hover .week-bar { background: rgb(var(--accent) / 0.55); }
  .week-col.is-selected .week-bar { background: rgb(var(--accent)); }
  .week-cap {
    @apply invisible absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-bold text-ink opacity-0;
    bottom: calc(max(3px, 100% * var(--h)) + 4px);
    transition: bottom 0.8s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s ease;
  }
  .week-col.is-selected .week-cap { @apply visible opacity-100; }
  .week-day { @apply mt-1.5 h-5 text-center text-xs font-medium text-muted; }
  .week-col.is-today .week-day { @apply font-bold text-accent-ink; }
  .week-totals { @apply mt-4 grid gap-2 border-t border-line pt-4 sm:grid-cols-3; }
  .week-totals div { @apply flex items-baseline justify-between gap-3 sm:block; }
  .week-totals dt { @apply text-[13px] font-medium text-muted sm:text-xs; }
  .week-totals dd { @apply m-0 break-words text-[15px] font-bold text-ink; }

  /* National holidays (from the API): lembar kalender dinding dengan "tanggal merah". */
  .holiday-status { @apply mt-1 inline-flex items-center gap-1.5 rounded-full bg-ink/[0.06] px-2.5 py-0.5 text-[13px] font-semibold text-muted; }
  .holiday-status::before { content: ''; @apply h-2 w-2 shrink-0 rounded-full bg-current; }
  .holiday-status[data-state='loading']::before { animation: twinkle 0.7s ease-in-out infinite alternate; }
  .holiday-status[data-state='ok'] { @apply bg-green-soft text-green; }
  .holiday-status[data-state='error'] { @apply bg-red-soft text-red; }
  .holiday-list { @apply m-0 list-none p-0; }
  .holiday-item { @apply flex items-start gap-3.5 border-t border-line py-3 first:border-t-0; }
  .holiday-date { @apply grid h-[58px] w-[52px] shrink-0 content-start overflow-hidden rounded-lg border border-line-strong bg-surface text-center leading-none; }
  .holiday-date small { @apply order-first block bg-papan py-1 text-[11px] font-semibold text-papan-ink; }
  .holiday-date strong { @apply mt-1.5 block text-xl font-extrabold text-red; font-variant-numeric: tabular-nums; }
  .holiday-note { @apply mt-1.5 text-[14px] leading-snug text-yellow; }
  .holiday-note.is-off { @apply text-green; }
  .link-btn { @apply cursor-pointer border-0 bg-transparent p-0 font-sans text-[14px] font-semibold text-accent-ink underline underline-offset-2; }

  /* Booking link */
  .share-card { @apply relative grid gap-5 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-7 sm:p-6; }
  /* QR code: always dark on white (also in dark mode) so every phone camera can read it. */
  .qr-box {
    @apply mx-auto grid h-44 w-44 cursor-zoom-in place-items-center rounded-xl border border-line bg-white p-2 sm:h-48 sm:w-48;
  }
  .qr-box svg, .qr-big svg { @apply block h-full w-full; }
  .qr-big { @apply mx-auto w-full max-w-[340px] rounded-2xl bg-white p-2; }
  .link-field { @apply flex items-center gap-2 rounded-xl border border-line-strong bg-raised py-1.5 pl-3.5 pr-1.5; }
  .link-field-text { @apply min-w-0 flex-1 truncate font-mono text-[13px] text-ink sm:text-sm; }
  .btn.is-copied { @apply border-green bg-green-soft text-green; }

  /* ---------- Buku kas (Keuangan): rows and columns like a paper cash book ---------- */
  .ledger { @apply overflow-hidden rounded-2xl border border-line bg-surface; }
  .ledger-head { @apply flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-double border-line-strong px-4 py-4 sm:px-5; }
  .ledger-scroll { @apply overflow-x-auto; }
  .ledger-table { @apply w-full border-collapse text-[13.5px] sm:text-[15px]; font-variant-numeric: tabular-nums; }
  .ledger-table th {
    @apply whitespace-nowrap border-b-2 border-line-strong bg-raised px-2 py-2.5 text-left text-[13px] font-semibold text-muted sm:px-3;
  }
  .ledger-table td { @apply border-b border-line px-2 py-2.5 align-top sm:px-3; }
  .ledger-table th + th, .ledger-table td + td { border-left: 1px solid rgb(var(--line)); }
  .ledger-table .ledger-num { @apply w-[1%] whitespace-nowrap text-right; }
  .ledger-date { @apply w-[1%] whitespace-nowrap text-muted; }
  .ledger-no { @apply w-[1%] text-center text-muted; }
  .ledger-row { @apply cursor-pointer transition-colors hover:bg-accent/[0.06]; }
  .ledger-row.is-even-day { background: rgb(var(--raised) / 0.45); }
  .ledger-row.is-even-day:hover { @apply bg-accent/[0.06]; }
  .ledger-edit { @apply block w-full cursor-pointer border-0 bg-transparent p-0 text-left font-sans text-inherit; }
  .ledger-edit strong { @apply block break-words font-semibold text-ink; }
  .ledger-edit small { @apply block break-words text-[12.5px] text-muted sm:text-[13px]; }
  .ledger-saldo { @apply font-semibold text-ink; }
  .ledger-saldo.is-minus { @apply text-red; }
  .ledger-opening td { @apply bg-yellow-soft/50 text-body; }
  /* Phones: one "Jumlah" column (+ / −) instead of separate Masuk and Keluar, so Saldo still fits. */
  .ledger-wide { @apply hidden sm:table-cell; }
  .ledger-narrow { @apply sm:hidden; }
  .ledger-wide-row { @apply hidden sm:table-row; }
  .ledger-narrow-row { @apply sm:hidden; }
  .ledger-table tfoot { @apply border-t-2 border-line-strong; }
  .ledger-foot td { @apply border-b-0 bg-raised font-bold text-ink; }
  .ledger-final td { @apply text-[1.02rem]; }
  .ledger-final .ledger-num:last-child { border-bottom: 3px double rgb(var(--ink)); }

  /* ---------- Data tables (Database Obat, batches, stock history) ---------- */
  /* Phones: each row becomes a small card and every cell shows its column name (data-label). */
  .table-card { @apply overflow-x-auto rounded-2xl border border-line bg-surface; }
  .data-table { @apply w-full border-collapse text-[14.5px]; }
  .data-table th {
    @apply whitespace-nowrap border-b border-line-strong bg-raised px-3 py-2.5 text-left text-[13px] font-semibold text-muted;
  }
  .data-table td { @apply border-b border-line px-3 py-3 align-top; }
  .data-table tbody tr { @apply transition-colors hover:bg-accent/[0.04]; }
  .data-table tbody tr:last-child td { @apply border-b-0; }
  .data-table .num { @apply whitespace-nowrap text-right max-md:whitespace-normal max-md:text-left; font-variant-numeric: tabular-nums; }
  .data-table .cell-main { @apply md:min-w-[210px]; }
  .data-table tr.is-muted { @apply opacity-60; }
  .data-table thead { @apply max-md:hidden; }
  .data-table tbody tr { @apply max-md:grid max-md:gap-1.5 max-md:border-b max-md:border-line max-md:px-4 max-md:py-3.5; }
  .data-table tbody tr:last-child { @apply max-md:border-b-0; }
  .data-table td { @apply max-md:border-0 max-md:p-0 max-md:text-left; }
  .data-table td[data-label]::before { content: attr(data-label) ': '; @apply hidden text-[12.5px] font-semibold text-muted max-md:inline; }
  .data-table td.cell-actions { @apply max-md:pt-1.5; }
  .cell-title { @apply block break-words font-semibold text-ink no-underline hover:text-accent-ink; }
  .cell-sub { @apply block break-words text-[13px] text-muted; }
  .row-actions { @apply flex flex-wrap gap-1.5 md:flex-nowrap md:justify-end; }

  /* Tanda golongan obat, sama seperti di kemasan (Permenkes 917/1993): lingkaran bergaris hitam. */
  .drug-mark { @apply mr-0.5 inline-grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.5px] align-[-0.25em] text-[11px] font-extrabold leading-none; border-color: #10201d; }
  [data-theme='dark'] .drug-mark { border-color: #ecf5f2; }
  .drug-mark.is-bebas { background: #1fa34a; }
  .drug-mark.is-bebas_terbatas { background: #1d5fb4; }
  .drug-mark.is-keras { background: #d92d20; color: #10201d; }
  .drug-mark.is-narkotika_psikotropika { background: #fff; color: #d92d20; }

  /* Warning tiles above the medicine list; they double as filters. */
  .alert-tiles { @apply grid overflow-hidden rounded-2xl border border-line bg-surface sm:grid-cols-3; }
  .alert-tile { @apply flex min-h-[68px] cursor-pointer items-center gap-3 border-0 border-t border-solid border-line bg-transparent px-4 py-3 text-left font-sans text-inherit transition-colors first:border-t-0 hover:bg-raised/60 sm:border-l sm:border-t-0 sm:first:border-l-0; }
  .alert-tile[aria-pressed='true'] { @apply bg-accent-soft; }
  .alert-tile strong { @apply block shrink-0 text-2xl font-extrabold leading-none tracking-[-0.02em]; color: rgb(var(--tone)); font-variant-numeric: tabular-nums; }
  .alert-tile small { @apply block text-[14px] leading-snug text-body; }

  .toolbar { @apply grid grid-cols-2 gap-2.5 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]; }
  .toolbar .search { @apply col-span-2 lg:col-span-1; }
  .toolbar .input { @apply min-w-0; }
  .toolbar #filter-category { @apply max-lg:col-span-2; }
  select.input { @apply cursor-pointer; }

  /* Wider pop-up for long forms, split into titled sections. */
  dialog.dialog-wide { @apply w-[min(760px,100%)]; }
  .form-section { @apply grid gap-3 border-t border-line pt-4; }
  .form-section-title { @apply text-[15px] font-bold text-ink; }
  .check-row { @apply flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong p-3.5; }
  .check-row input { @apply mt-1 h-5 w-5 shrink-0 accent-[rgb(var(--green-solid))]; }

  /* Medicine picker in the prescription form. */
  .picker { @apply grid max-h-72 gap-1 overflow-y-auto rounded-xl border border-line bg-surface p-1.5; }
  .picker-item {
    @apply flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left font-sans text-inherit hover:bg-accent/[0.07] disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent;
  }
  .rx-item { @apply grid gap-3 rounded-xl border border-line bg-raised/40 p-3.5; }
  .rx-item-head { @apply flex items-start justify-between gap-3; }

  /* ---------- Nakesa Patient (the patient app) inside Nakesa Pro ---------- */
  /* Strip that links to the "Tampil di Nakesa Patient" switch. */
  .np-strip { @apply flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 text-inherit no-underline transition-colors hover:border-accent; }
  .np-strip-icon { @apply grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-xl text-accent-ink; }
  .np-strip strong { @apply block font-semibold text-ink; }
  .np-strip small { @apply block text-[13px] leading-snug text-muted; }
  .np-strip-go { @apply shrink-0 text-sm font-semibold text-accent-ink; }

  /* Layanan & Harga */
  .svc-index { @apply grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-soft text-sm font-bold text-teal; }
  .svc-item.is-hidden { @apply opacity-70; }
  .svc-item.is-hidden .item-title { @apply line-through decoration-muted/60; }
  .svc-pill { @apply rounded-full border border-line-strong bg-raised px-3 py-1 text-sm font-medium text-ink; }
  .svc-starter { background: radial-gradient(circle at 50% 0%, rgb(var(--teal) / 0.1), transparent 55%), rgb(var(--surface)); }

  /* Praktik page: the Nakesa Patient panel */
  .np-panel { @apply relative scroll-mt-24 rounded-2xl border border-line bg-surface p-5 sm:p-7; }
  .np-eyebrow { @apply inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink; }
  .np-head { @apply flex flex-wrap items-start justify-between gap-4; }
  .np-listed { @apply min-w-[250px] rounded-xl bg-raised px-4 py-3; }
  .np-grid { @apply mt-6 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_320px]; }
  .np-ready { @apply grid gap-4 rounded-xl bg-raised/70 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:p-5; }
  .np-ring { @apply relative mx-auto grid h-[92px] w-[92px] place-items-center; }
  .np-ring svg { @apply absolute inset-0 h-full w-full -rotate-90; }
  .np-ring circle { fill: none; stroke-width: 8; }
  .np-ring .ring-track { stroke: rgb(var(--line)); }
  .np-ring .ring-fill { stroke: rgb(var(--teal)); stroke-linecap: round; transition: stroke-dashoffset 0.8s cubic-bezier(0.2, 0.8, 0.2, 1), stroke 0.3s; }
  .np-ring.is-full .ring-fill { stroke: rgb(var(--green)); }
  .np-ring strong { @apply text-[1.35rem] font-extrabold text-ink; }
  .np-checks { @apply grid gap-1 sm:grid-cols-2; }
  .np-check { @apply flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-2 text-left font-sans text-sm font-medium text-ink transition hover:bg-ink/5; }
  .np-check-mark { @apply grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-line-strong text-[11px] font-bold text-transparent transition; }
  .np-check.is-done { @apply font-normal text-muted; }
  .np-check.is-done .np-check-mark { @apply border-green-solid bg-green-solid text-white; animation: pop 0.3s ease; }
  .np-check-go { @apply ml-auto shrink-0 text-xs font-semibold text-accent-ink; }
  .np-check.is-done .np-check-go { @apply hidden; }
  .np-counter { @apply text-right text-xs text-muted; }
  .np-location { @apply flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line-strong bg-raised/50 px-3.5 py-3 text-sm; }

  /* Phone mock-up in the patient app's own look (light + teal), also in dark mode. */
  .pp-phone {
    @apply relative mx-auto w-full max-w-[320px] rounded-[42px] p-3;
    background: linear-gradient(160deg, #2e2e2c, #111110);
    box-shadow: 0 30px 60px -28px rgb(0 0 0 / 0.6), inset 0 0 0 2px #3c3c3a;
  }
  .pp-notch { @apply absolute left-1/2 top-3 z-[2] h-6 w-28 -translate-x-1/2 rounded-b-2xl bg-[#111110]; }
  .pp-screen { @apply grid min-h-[540px] content-start gap-2.5 overflow-hidden rounded-[32px] bg-[#F4F7F6] px-3.5 pb-4 pt-10 font-sans text-[#10201D]; }
  .pp-status { @apply absolute left-9 right-9 top-[19px] z-[3] flex justify-between text-[11px] font-semibold text-[#10201D]; }
  .pp-search { @apply flex items-center gap-2 rounded-2xl border border-[#E0E8E6] bg-white px-3 py-2.5 text-[12.5px] text-[#8C9B98]; }
  .pp-card { @apply flex gap-2.5 rounded-2xl border border-[#E0E8E6] bg-white p-3; box-shadow: 0 4px 12px rgb(11 43 39 / 0.06); }
  .pp-avatar { @apply grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl; background: color-mix(in srgb, var(--pc) 14%, white); }
  .pp-card-body { @apply grid min-w-0 gap-0.5; }
  .pp-card-body strong { @apply break-words text-[14.5px] font-bold leading-snug; }
  .pp-card-body em { @apply text-[12px] font-semibold not-italic; }
  .pp-card-body small { @apply break-words text-[11.5px] leading-snug text-[#5B6C69]; }
  .pp-card-body small.pp-missing { @apply text-[#B45309]; }
  .pp-badge { @apply mt-1 justify-self-start rounded-full bg-[#EEF2F1] px-2 py-0.5 text-[10.5px] font-semibold text-[#5B6C69]; }
  .pp-badge.is-open { @apply bg-[#E8F6EC] text-[#15803D]; }
  .pp-section { @apply mt-1 text-[13px] font-bold; }
  .pp-service { @apply flex items-center gap-2 rounded-xl border border-[#E0E8E6] bg-white px-3 py-2.5 font-sans text-[#10201D]; }
  .pp-service strong { @apply block break-words text-[12.5px] font-semibold; }
  .pp-service small { @apply block break-words text-[11px] leading-snug text-[#5B6C69]; }
  .pp-meta { @apply mt-0.5 flex flex-wrap gap-1 text-[11px] text-[#5B6C69]; }
  .pp-price { @apply font-semibold text-[#0F766E]; }
  .pp-price.is-ask { @apply font-medium text-[#5B6C69]; }
  .pp-radio { @apply ml-auto h-4 w-4 shrink-0 rounded-full border-2 border-[#C5D0CE]; }
  .pp-more, .pp-empty { @apply text-center text-[11.5px] text-[#5B6C69]; }
  .pp-cta { @apply mt-1 rounded-xl bg-[#0F766E] py-3 text-center text-[13px] font-bold text-white; }
  .pp-off {
    @apply absolute inset-3 grid content-center justify-items-center gap-1 rounded-[32px] px-6 text-center text-white;
    background: rgb(16 32 29 / 0.62);
    backdrop-filter: blur(3px) grayscale(0.6);
  }
  .pp-off span { @apply text-3xl; animation: pop 0.35s ease; }
  .pp-off small { @apply text-[12.5px] text-white/80; }
  .pp-mini { @apply grid gap-2 rounded-2xl bg-[#F4F7F6] p-3; }
  .pp-hidden-note { @apply text-center text-xs font-semibold text-[#B45309]; }

  /* ---------- Small text helpers still used by JS templates ---------- */
  .muted { @apply text-muted; }
  .small { @apply text-sm; }
}

/* Wide screens: fixed sidebar, can collapse to icons. */
@media (min-width: 900px) {
  body.app.has-nav { padding-left: var(--side-width); }
  body.nav-ready { transition: padding-left 0.2s ease; }
  body.app.has-nav .app-nav { transform: none; width: var(--side-width); box-shadow: none; }
  .nav-backdrop, .side-close { display: none; }
  body.nav-open { overflow: auto; }
  body.nav-collapsed { --side-width: 72px; }
  body.nav-collapsed .side-logo-text, body.nav-collapsed .side-profile-text, body.nav-collapsed .side-share { display: none; }
  body.nav-collapsed .side-menu { gap: 0; }
  /* Icons only: item names stay readable for screen readers; a tooltip (.nav-tip) shows them on hover. */
  body.nav-collapsed .nav-link .nav-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  body.nav-collapsed .side-label { height: 1px; margin: 10px 8px; padding: 0; font-size: 0; background: rgb(var(--line)); }
  body.nav-collapsed .nav-link { justify-content: center; padding: 0; }
  body.nav-collapsed .side-head { justify-content: center; }
  body.nav-collapsed .side-profile { flex-direction: column; padding: 6px 0; }
  body.nav-collapsed .nav-badge { position: absolute; top: 2px; right: 4px; height: 18px; min-width: 18px; font-size: 0.68rem; }
  .toast { bottom: 24px; }
  body.has-nav .toast { left: calc(50% + var(--side-width) / 2); }
}

/* Computers / laptops: denser sizes like Notion (phones keep the big, easy-to-tap sizes).
   Tailwind spacing is in rem, so the smaller root font also tightens paddings and gaps. */
@media (min-width: 900px) {
  html { font-size: 15px; }
  body { font-size: 15.5px; }
  .btn { min-height: 40px; font-size: 14.5px; }
  .btn-small { min-height: 34px; font-size: 13.5px; }
  .btn-big { min-height: 46px; font-size: 15px; }
  .input { min-height: 40px; padding-top: 8px; padding-bottom: 8px; font-size: 15px; }
  input.input[type='date'], input.input[type='time'], select.input { height: 40px; }
  .nav-link { min-height: 42px; font-size: 14.5px; }
  .tabs button { min-height: 40px; font-size: 14.5px; }
  .chip { min-height: 34px; }
  .choice span { min-height: 36px; }
  .segmented .choice span { min-height: 44px; font-size: 15px; }
  .stepper button { height: 36px; width: 40px; }
  .item-title { font-size: 1rem; }
}

/* Wide laptop screens: a list row puts its buttons on the right instead of below. */
@media (min-width: 1024px) {
  .item:has(> .item-actions), .item:has(> .row-between) { grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 24px; }
  .item > .item-actions { justify-content: flex-end; }
  .item > .row-between { justify-content: flex-end; gap: 12px; }
}

/* Phones: pop-ups become bottom sheets with a grab handle. */
@media (max-width: 600px) {
  dialog { margin: auto 0 0; max-width: 100%; border-radius: 20px 20px 0 0; border-bottom: 0; }
  dialog:not(.popup-center)::before { content: ''; display: block; width: 40px; height: 5px; margin: 10px auto -8px; border-radius: 99px; background: rgb(var(--line-strong)); }
  dialog.popup-center { margin: auto; border-radius: 20px; border-bottom: 1px solid rgb(var(--line)); }
  dialog[open]:not(.popup-center) { animation: sheet-in 0.3s cubic-bezier(0.2, 0.8, 0.2, 1); }
  dialog.is-closing:not(.popup-center) { animation: sheet-out 0.2s ease-in forwards; }
}

/* Smooth colour change while switching theme (class set briefly by theme.js). */
.theme-switching, .theme-switching *, .theme-switching *::before, .theme-switching *::after {
  transition: background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease !important;
}

/* Printing (e.g. the cash book): only the page content, no menu, header or buttons. */
@media print {
  body.app.has-nav { padding-left: 0 !important; }
  .app-header, .app-nav, .tab-bar, .nav-backdrop, .toast, dialog { display: none !important; }
  .app-main { max-width: none; padding: 0; }
  .app-main > * { animation: none !important; }
  .card, .stat, .ledger { box-shadow: none !important; }
  .ledger-scroll { overflow: visible; }
  .ledger-table tr { break-inside: avoid; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after, ::backdrop { animation: none !important; transition: none !important; }
}
`;
  document.head.append(style);
})();
