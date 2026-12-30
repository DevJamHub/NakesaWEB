-- Integrasi web NAKESA dengan aplikasi Nakesa Patient, bagian 2: notifikasi dan push jarak jauh.
--
--   Praktik mengonfirmasi / menolak / memindahkan booking  -> pasien diberi tahu
--   Pasien membuat atau membatalkan janji                  -> pemilik praktik diberi tahu
--
-- Setiap pemberitahuan menjadi satu baris di public.notifications (tampil di aplikasi lewat Realtime) dan
-- satu push ke HP penerimanya lewat Expo Push Service (pg_net), yang tetap sampai walaupun aplikasinya tertutup.
--
-- Isi push otomatis tidak memuat nama pasien, layanan, keluhan, atau alasan penolakan, karena push bisa
-- terbaca orang lain di layar kunci. Rinciannya baru terlihat setelah aplikasi dibuka.

-- pg_net: mengirim permintaan HTTP dari database. Tersedia di Supabase; dilewati di Postgres biasa.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Notifikasi di dalam aplikasi
-- ---------------------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in (
               'dikonfirmasi', 'ditolak', 'dibatalkan', 'dijadwalkan_ulang', 'selesai', 'pesan', -- untuk pasien
               'booking_baru', 'dibatalkan_pasien')),                                            -- untuk pemilik praktik
  title      text not null check (char_length(title) between 1 and 120),
  body       text not null check (char_length(body) between 1 and 500),
  booking_id uuid references public.bookings (id) on delete cascade,
  sender_id  uuid references public.profiles (id) on delete set null, -- hanya untuk kind 'pesan'
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_booking_idx on public.notifications (booking_id);
create index notifications_sender_idx on public.notifications (sender_id, created_at) where sender_id is not null;

comment on table public.notifications is
  'Notifikasi pasien dan pemilik praktik. Ditulis hanya oleh private.add_notification(), tidak lewat API.';

alter table public.notifications enable row level security;

create policy "Users read their own notifications" on public.notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users mark their own notifications" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users delete their own notifications" on public.notifications
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Hanya penanda "sudah dibaca" yang boleh diubah; isi notifikasi tidak bisa ditulis lewat API.
revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Alamat push HP (pasien maupun tenaga kesehatan)
-- ---------------------------------------------------------------------------
create table public.push_tokens (
  token      text primary key check (token ~ '^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{1,200}\]$'),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  platform   text check (platform in ('android', 'ios')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);

comment on table public.push_tokens is
  'Tidak bisa dibaca lewat API sama sekali. Ditulis lewat register_push_token().';

-- RLS menyala tanpa policy: tidak ada yang boleh lewat API, termasuk pemiliknya.
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

create function public.register_push_token(p_token text, p_platform text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Masuk dulu untuk menerima notifikasi.';
  end if;
  if p_token is null or p_token !~ '^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{1,200}\]$' then
    raise exception 'Alamat push tidak valid.';
  end if;

  -- Satu HP hanya milik satu akun: kalau HP-nya ganti akun, pemilik lama tidak lagi menerima push di sana.
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, v_uid, case when p_platform in ('android', 'ios') then p_platform end)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();

  -- Paling banyak 5 HP per akun; yang paling lama tidak dipakai dilepas.
  delete from public.push_tokens
  where user_id = v_uid
    and token not in (
      select t.token from public.push_tokens t
      where t.user_id = v_uid order by t.updated_at desc, t.token limit 5);
end;
$$;

create function public.remove_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = p_token and user_id = (select auth.uid());
$$;

revoke all on function public.register_push_token(text, text), public.remove_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text), public.remove_push_token(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Mengirim push
-- ---------------------------------------------------------------------------
create function private.send_push(p_user_id uuid, p_title text, p_body text, p_screen text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_messages jsonb;
begin
  -- Token yang 90 hari tidak diperbarui dianggap sudah tidak dipakai (aplikasi memperbaruinya setiap dibuka).
  select jsonb_agg(jsonb_build_object(
           'to', t.token, 'title', p_title, 'body', p_body, 'sound', 'default',
           'channelId', 'default', 'priority', 'high', 'data', jsonb_build_object('screen', p_screen)))
    into v_messages
  from public.push_tokens t
  where t.user_id = p_user_id and t.updated_at > now() - interval '90 days';

  if v_messages is null then
    return;
  end if;

  perform net.http_post(
    url     := 'https://exp.host/--/api/v2/push/send',
    body    := v_messages,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb);
exception when others then
  -- Push yang gagal tidak boleh menggagalkan perubahan booking yang sedang disimpan praktik.
  raise warning 'Push gagal dikirim: %', sqlerrm;
end;
$$;

-- Satu pemberitahuan: baris di aplikasi + push ke HP. p_screen: halaman yang dibuka saat push diketuk.
create function private.add_notification(
  p_user_id uuid, p_kind text, p_title text, p_body text, p_booking_id uuid, p_screen text, p_sender_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.notifications (user_id, kind, title, body, booking_id, sender_id)
  values (p_user_id, p_kind, p_title, p_body, p_booking_id, p_sender_id)
  returning id into v_id;

  delete from public.notifications where user_id = p_user_id and created_at < now() - interval '180 days';

  perform private.send_push(p_user_id, p_title, p_body, p_screen);
  return v_id;
end;
$$;

-- "Senin, 28 Desember 2026 pukul 09.00"
create function private.appointment_when(p_date date, p_time time)
returns text
language sql
immutable
set search_path = ''
as $$
  select (array['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'])[extract(dow from p_date)::int + 1]
         || ', ' || extract(day from p_date)::int || ' '
         || (array['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
                   'September', 'Oktober', 'November', 'Desember'])[extract(month from p_date)::int]
         || ' ' || extract(year from p_date)::int
         || coalesce(' pukul ' || to_char(p_time, 'HH24.MI'), '');
$$;

-- Praktik mengubah booking -> pasien diberi tahu.
create function private.notify_booking_patient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_practice text;
  v_when     text := private.appointment_when(new.booking_date, new.booking_time);
  v_moved    boolean := (new.booking_date, new.booking_time) is distinct from (old.booking_date, old.booking_time);
  v_kind     text;
  v_title    text;
  v_body     text;
begin
  -- Hanya janji dari aplikasi pasien, dan hanya kalau yang mengubah bukan pasien itu sendiri.
  if new.patient_user_id is null or (select auth.uid()) is not distinct from new.patient_user_id then
    return null;
  end if;

  select name into v_practice from public.practices where owner_id = new.owner_id;
  v_practice := coalesce(v_practice, 'Praktik');

  if v_moved and new.status in ('baru', 'dikonfirmasi') then
    -- Termasuk booking baru yang langsung dikonfirmasi praktik di jam lain.
    v_kind := 'dijadwalkan_ulang';
    v_title := 'Jadwal janji temu berubah';
    v_body := v_practice || ' memindahkan janji temu Anda ke ' || v_when || '.';
  elsif new.status is distinct from old.status then
    if new.status = 'dikonfirmasi' then
      v_kind := 'dikonfirmasi';
      v_title := 'Janji temu dikonfirmasi';
      v_body := v_practice || ' mengonfirmasi janji temu Anda pada ' || v_when || '.';
    elsif new.status = 'ditolak' then
      v_kind := 'ditolak';
      v_title := 'Janji temu ditolak';
      v_body := v_practice || ' tidak bisa menerima janji temu Anda pada ' || v_when || '. Buka aplikasi untuk melihat alasannya.';
    elsif new.status = 'batal' then
      v_kind := 'dibatalkan';
      v_title := 'Janji temu dibatalkan';
      v_body := v_practice || ' membatalkan janji temu Anda pada ' || v_when || '. Buka aplikasi untuk melihat alasannya.';
    elsif new.status = 'selesai' then
      v_kind := 'selesai';
      v_title := 'Janji temu selesai';
      v_body := 'Terima kasih sudah berkunjung ke ' || v_practice || '.';
    end if;
  end if;

  if v_kind is not null then
    perform private.add_notification(new.patient_user_id, v_kind, v_title, v_body, new.id, '/janji/' || new.id::text);
  end if;
  return null;
end;
$$;

-- Pasien membuat (lewat aplikasi atau link booking) atau membatalkan janji -> pemilik praktik diberi tahu.
create function private.notify_booking_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_when   text := private.appointment_when(new.booking_date, new.booking_time);
  v_screen text := '/nakes/booking/' || new.id::text;
begin
  if (select auth.uid()) is not distinct from new.owner_id then
    return null; -- dicatat atau diubah oleh praktik sendiri
  end if;

  if tg_op = 'INSERT' then
    if new.source = 'online' and new.status = 'baru' then
      perform private.add_notification(new.owner_id, 'booking_baru', 'Booking baru',
        'Ada booking untuk ' || v_when || '. Konfirmasi supaya pasien tahu.', new.id, v_screen);
    end if;
  elsif new.status = 'batal' and old.status is distinct from 'batal' and new.cancelled_by = 'pasien' then
    perform private.add_notification(new.owner_id, 'dibatalkan_pasien', 'Pasien membatalkan janji',
      'Janji temu ' || v_when || ' dibatalkan pasien. Jamnya bisa dipesan lagi.', new.id, v_screen);
  end if;
  return null;
end;
$$;

revoke all on function private.send_push(uuid, text, text, text),
  private.add_notification(uuid, text, text, text, uuid, text, uuid), private.appointment_when(date, time),
  private.notify_booking_patient(), private.notify_booking_owner() from public, anon, authenticated;

create trigger bookings_notify_patient
  after update of status, booking_date, booking_time on public.bookings
  for each row execute function private.notify_booking_patient();

create trigger bookings_notify_owner
  after insert or update of status on public.bookings
  for each row execute function private.notify_booking_owner();

-- ---------------------------------------------------------------------------
-- 4. Realtime: aplikasi langsung tahu ada perubahan tanpa memuat ulang.
--    Realtime tetap memakai RLS, jadi setiap orang hanya menerima barisnya sendiri.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notifications, public.bookings;
  end if;
end;
$$;
