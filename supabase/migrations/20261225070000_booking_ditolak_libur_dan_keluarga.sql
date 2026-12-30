-- Integrasi web NAKESA (praktik) dengan aplikasi Nakesa Patient (pasien), bagian 1: booking.
--
--   1. Nomor SIP praktik, tampil ke pasien sebagai tanda pengenal praktik.
--   2. Status booking "ditolak" (sebelumnya penolakan dan pembatalan sama-sama "batal"), dengan
--      alasan dari praktik, dan catatan siapa yang membatalkan.
--   3. Tanggal libur praktik: tanggal itu tidak bisa dipesan, baik dari link booking maupun aplikasi.
--   4. Pasien bisa membuat janji untuk orang lain (misalnya anaknya).
--
-- Migrasi ini hanya menambah kolom, tabel, dan pilihan status. Data lama tidak diubah.

-- ---------------------------------------------------------------------------
-- 1. Nomor SIP (Surat Izin Praktik), diisi sendiri oleh praktik
-- ---------------------------------------------------------------------------
alter table public.practices
  add column sip_number text check (char_length(sip_number) <= 60);

comment on column public.practices.sip_number is
  'Nomor Surat Izin Praktik. Diisi sendiri oleh praktik dan belum diverifikasi NAKESA.';

grant insert (sip_number), update (sip_number) on public.practices to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Status booking: tambah "ditolak"
-- ---------------------------------------------------------------------------
alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('baru', 'dikonfirmasi', 'selesai', 'batal', 'ditolak'));

alter table public.bookings
  add column status_note  text check (char_length(status_note) <= 300),
  add column cancelled_by text check (cancelled_by in ('pasien', 'praktik')),
  add column booked_by    text check (char_length(booked_by) <= 120);

comment on column public.bookings.status_note is 'Alasan penolakan / pembatalan dari praktik. Pasien bisa membacanya.';
comment on column public.bookings.cancelled_by is 'Diisi otomatis saat status menjadi "batal".';
comment on column public.bookings.booked_by is
  'Nama pemilik akun Nakesa Patient, hanya kalau janjinya dibuat untuk orang lain (misalnya anaknya).';

-- Saat booking diubah: catat siapa yang membatalkan, dan geser jam selesai kalau jamnya dipindah.
create function private.prepare_booking_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.cancelled_by := case
      when new.status <> 'batal' then null
      when (select auth.uid()) = old.patient_user_id then 'pasien'
      else 'praktik'
    end;
  end if;

  if new.booking_time is distinct from old.booking_time
     and new.end_time is not distinct from old.end_time then
    new.end_time := new.booking_time + (old.end_time - old.booking_time); -- null kalau salah satunya kosong
  end if;
  return new;
end;
$$;

revoke all on function private.prepare_booking_update() from public, anon, authenticated;

create trigger bookings_prepare_update
  before update on public.bookings
  for each row execute function private.prepare_booking_update();

-- ---------------------------------------------------------------------------
-- 3. Tanggal libur praktik
-- ---------------------------------------------------------------------------
create table public.practice_closures (
  id          uuid primary key default gen_random_uuid(),
  practice_id uuid not null default private.current_practice_id()
              references public.practices (id) on delete cascade,
  closed_on   date not null,
  note        text check (char_length(note) <= 120),
  created_at  timestamptz not null default now(),
  unique (practice_id, closed_on)
);

comment on table public.practice_closures is
  'Tanggal praktik tutup (libur nasional, cuti, acara). Mengalahkan jadwal mingguan di practice_hours.';

alter table public.practice_closures enable row level security;

create policy "Members read closures" on public.practice_closures
  for select to authenticated
  using (practice_id in (select private.my_practices()));
create policy "Health workers add closures" on public.practice_closures
  for insert to authenticated
  with check (practice_id in (select private.my_clinical_practices()));
create policy "Health workers remove closures" on public.practice_closures
  for delete to authenticated
  using (practice_id in (select private.my_clinical_practices()));

revoke all on public.practice_closures from anon, authenticated;
grant select, delete on public.practice_closures to authenticated;
grant insert (practice_id, closed_on, note) on public.practice_closures to authenticated;

create function private.is_practice_closed(p_practice_id uuid, p_date date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.practice_closures
    where practice_id = p_practice_id and closed_on = p_date);
$$;

-- Tanggal libur dari hari ini sampai 60 hari ke depan (batas booking), untuk ditampilkan ke pasien.
create function private.closures_json(p_practice_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('date', c.closed_on, 'note', c.note) order by c.closed_on), '[]'::jsonb)
  from public.practice_closures c
  where c.practice_id = p_practice_id
    and c.closed_on between (now() at time zone 'Asia/Jakarta')::date
                        and (now() at time zone 'Asia/Jakarta')::date + 60;
$$;

revoke all on function private.is_practice_closed(uuid, date), private.closures_json(uuid)
  from public, anon, authenticated;

-- Slot jam: sama seperti sebelumnya, ditambah satu syarat, yaitu tanggalnya bukan tanggal libur.
-- Dipakai link booking (get_public_slots, create_booking) dan aplikasi pasien (patient_available_slots,
-- patient_book_appointment), jadi satu aturan ini berlaku untuk keduanya.
-- p_except: booking yang sedang dipindah jadwalnya, supaya jamnya sendiri tidak dianggap terisi.
-- Dihapus dulu karena jumlah parameternya bertambah; pemanggil lama tetap jalan (ada nilai bawaan).
drop function private.practice_slots(uuid, date, integer);

create function private.practice_slots(p_practice_id uuid, p_date date, p_minutes integer, p_except uuid default null)
returns table (starts_at time, ends_at time, available boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with practice as (
    select owner_id from public.practices
    where id = p_practice_id and not private.is_practice_closed(p_practice_id, p_date)
  ),
  slots as (
    select distinct s.ts
    from practice pr
    join public.practice_hours h
      on h.owner_id = pr.owner_id and h.day_of_week = extract(dow from p_date)::smallint
    cross join lateral generate_series(
      p_date + h.opens_at,
      p_date + h.closes_at - make_interval(mins => p_minutes),
      make_interval(mins => p_minutes)) as s (ts)
  )
  select s.ts::time,
         (s.ts + make_interval(mins => p_minutes))::time,
         s.ts > (now() at time zone 'Asia/Jakarta')
         and not exists (
           select 1
           from public.bookings b
           join practice pr on pr.owner_id = b.owner_id
           where b.booking_date = p_date
             and b.id is distinct from p_except
             and b.status in ('baru', 'dikonfirmasi')
             and b.booking_time is not null
             and p_date + b.booking_time < s.ts + make_interval(mins => p_minutes)
             and p_date + b.booking_time + coalesce(b.end_time - b.booking_time, interval '30 minutes') > s.ts)
  from slots s
  order by s.ts;
$$;

revoke all on function private.practice_slots(uuid, date, integer, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Link booking (tanpa login)
-- ---------------------------------------------------------------------------
create or replace function public.get_public_practice(p_slug text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'name', pr.name,
    'practitioner', p.full_name,
    'profession', p.profession,
    'specialty', pr.specialty,
    'sip_number', pr.sip_number,
    'address', pr.address,
    'phone', pr.phone,
    'is_open', pr.is_open,
    'booking_enabled', pr.booking_enabled,
    'hours', coalesce((
      select json_agg(json_build_object(
               'day', h.day_of_week,
               'opens', to_char(h.opens_at, 'HH24:MI'),
               'closes', to_char(h.closes_at, 'HH24:MI'))
             order by h.day_of_week, h.opens_at)
      from public.practice_hours h
      where h.owner_id = pr.owner_id
    ), '[]'::json),
    'closures', private.closures_json(pr.id),
    'services', private.services_json(pr.id)
  )
  from public.practices pr
  join public.profiles p on p.id = pr.owner_id
  where pr.booking_slug = p_slug;
$$;

-- Sama dengan 20261011143000_booking_time_within_hours.sql, ditambah pengecekan tanggal libur
-- (perlu ditulis terpisah untuk booking "kapan saja" yang tidak memilih jam).
create or replace function public.create_booking(
  p_slug      text,
  p_name      text,
  p_phone     text,
  p_date      date,
  p_time      time default null,
  p_service   text default null,
  p_complaint text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_practice  uuid;
  v_owner     uuid;
  v_enabled   boolean;
  v_now       timestamp := now() at time zone 'Asia/Jakarta';
  v_today     date := v_now::date;
  v_dow       smallint := extract(dow from p_date)::smallint;
  v_has_hours boolean;
  v_available boolean;
  v_end       time;
  v_id        uuid;
begin
  select id, owner_id, booking_enabled into v_practice, v_owner, v_enabled
  from public.practices
  where booking_slug = p_slug;

  if v_owner is null then
    raise exception 'Praktik tidak ditemukan.';
  end if;
  if not v_enabled then
    raise exception 'Booking online sedang ditutup. Silakan hubungi praktik langsung.';
  end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = '' then
    raise exception 'Nama dan nomor WhatsApp wajib diisi.';
  end if;
  if p_date is null or p_date < v_today or p_date > v_today + 60 then
    raise exception 'Pilih tanggal antara hari ini dan 60 hari ke depan.';
  end if;
  if private.is_practice_closed(v_practice, p_date) then
    raise exception 'Praktik libur pada tanggal ini. Pilih tanggal lain.';
  end if;

  v_has_hours := exists (select 1 from public.practice_hours where owner_id = v_owner);

  if v_has_hours then
    if not exists (
      select 1 from public.practice_hours
      where owner_id = v_owner and day_of_week = v_dow
    ) then
      raise exception 'Praktik tutup pada hari yang dipilih.';
    end if;
    if p_date = v_today and not exists (
      select 1 from public.practice_hours
      where owner_id = v_owner and day_of_week = v_dow and closes_at > v_now::time
    ) then
      raise exception 'Jam praktik hari ini sudah selesai. Pilih hari lain.';
    end if;
  end if;

  if p_time is not null then
    if p_date = v_today and p_time <= v_now::time then
      raise exception 'Jam yang dipilih sudah lewat. Pilih jam lain.';
    end if;

    if v_has_hours then
      perform pg_advisory_xact_lock(hashtextextended(v_practice::text || p_date::text, 0));

      select s.available, s.ends_at into v_available, v_end
      from private.practice_slots(v_practice, p_date, 30) s
      where s.starts_at = p_time;

      if not found then
        raise exception 'Jam yang dipilih di luar jam praktik. Pilih jam lain.';
      end if;
      if not v_available then
        raise exception 'Jam ini sudah dipesan pasien lain. Pilih jam lain.';
      end if;
    end if;
  end if;

  -- Penahan spam sederhana: paling banyak 3 booking per nomor dalam sehari.
  if (select count(*) from public.bookings
      where owner_id = v_owner
        and patient_phone = trim(p_phone)
        and created_at > now() - interval '1 day') >= 3 then
    raise exception 'Terlalu banyak booking dari nomor ini. Silakan hubungi praktik langsung.';
  end if;

  insert into public.bookings (owner_id, patient_name, patient_phone, booking_date,
                               booking_time, end_time, service, complaint, status, source)
  values (v_owner, trim(p_name), trim(p_phone), p_date, p_time, v_end,
          nullif(trim(p_service), ''), nullif(trim(p_complaint), ''), 'baru', 'online')
  returning id into v_id;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Aplikasi pasien
-- ---------------------------------------------------------------------------
create or replace function private.practice_summary(p_practice_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', pr.id,
    'name', pr.name,
    'specialty', pr.specialty,
    'sip_number', pr.sip_number,
    'address', pr.address,
    'city', pr.city,
    'province', pr.province,
    'phone', pr.phone,
    'is_open', pr.is_open,
    'booking_enabled', pr.booking_enabled,
    'latitude', pr.latitude,
    'longitude', pr.longitude,
    'profession', private.profession_json(o.profession),
    'practitioner', jsonb_build_object('id', o.id, 'full_name', o.full_name, 'avatar_url', o.avatar_url)
  )
  from public.practices pr
  join public.profiles o on o.id = pr.owner_id
  where pr.id = p_practice_id;
$$;

create or replace function public.patient_get_practice(p_practice_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_description text;
begin
  perform private.require_patient();

  select description into v_description from public.practices where id = p_practice_id and is_listed;
  if not found then
    raise exception 'Praktik tidak ditemukan.';
  end if;

  return private.practice_summary(p_practice_id) || jsonb_build_object(
    'description', v_description,
    'hours', private.practice_hours_json(p_practice_id),
    'closures', private.closures_json(p_practice_id),
    'services', private.services_json(p_practice_id),
    'health_workers', private.health_workers_json(p_practice_id));
end;
$$;

-- Satu janji temu seperti yang tampil di aplikasi pasien. is_listed: praktiknya masih bisa dibuka di aplikasi.
create or replace function private.appointment_json(p_booking_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', b.id,
    'status', b.status,
    'status_note', b.status_note,
    'cancelled_by', b.cancelled_by,
    'date', b.booking_date,
    'start_time', to_char(b.booking_time, 'HH24:MI'),
    'end_time', to_char(b.end_time, 'HH24:MI'),
    'patient_name', b.patient_name,
    'service', b.service,
    'service_id', b.service_id,
    'notes', b.complaint,
    'created_at', b.created_at,
    'updated_at', b.updated_at,
    'can_cancel', b.status in ('baru', 'dikonfirmasi')
                  and b.booking_date + coalesce(b.booking_time, time '23:59') > (now() at time zone 'Asia/Jakarta'),
    'practice', private.practice_summary(pr.id) || jsonb_build_object('is_listed', pr.is_listed),
    'health_worker', (
      select jsonb_build_object('id', p.id, 'full_name', p.full_name, 'profession', private.profession_json(p.profession))
      from public.profiles p where p.id = b.health_worker_id)
  )
  from public.bookings b
  left join public.practices pr on pr.owner_id = b.owner_id
  where b.id = p_booking_id;
$$;

-- Tambah p_patient_name: nama orang yang akan diperiksa kalau bukan pemilik akun. Kosong = pemilik akun.
-- Fungsi lama harus dihapus dulu karena jumlah parameternya berubah; pemanggil lama tetap jalan
-- karena parameter baru punya nilai bawaan.
drop function public.patient_book_appointment(uuid, date, time, uuid, text, uuid, text);

create function public.patient_book_appointment(
  p_practice_id      uuid,
  p_date             date,
  p_time             time,
  p_service_id       uuid default null,
  p_service_name     text default null,
  p_health_worker_id uuid default null,
  p_notes            text default null,
  p_patient_name     text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid          uuid := private.require_patient();
  v_today        date := (now() at time zone 'Asia/Jakarta')::date;
  v_owner        uuid;
  v_enabled      boolean;
  v_name         text;
  v_phone        text;
  v_for          text := nullif(trim(p_patient_name), '');
  v_service_id   uuid;
  v_service_name text;
  v_minutes      integer := 30;
  v_id           uuid;
begin
  select owner_id, booking_enabled into v_owner, v_enabled
  from public.practices
  where id = p_practice_id and is_listed;

  if v_owner is null then
    raise exception 'Praktik tidak ditemukan.';
  end if;
  if not v_enabled then
    raise exception 'Booking online sedang ditutup. Silakan hubungi praktik langsung.';
  end if;

  select nullif(trim(p.full_name), ''), nullif(trim(pp.phone), '') into v_name, v_phone
  from public.profiles p
  left join public.patient_profiles pp on pp.id = p.id
  where p.id = v_uid;
  if v_name is null or v_phone is null then
    raise exception 'Lengkapi nama dan nomor HP di profil Anda dulu.';
  end if;
  if char_length(v_for) > 120 then
    raise exception 'Nama pasien terlalu panjang.';
  end if;

  if p_date is null or p_date < v_today or p_date > v_today + 60 then
    raise exception 'Pilih tanggal antara hari ini dan 60 hari ke depan.';
  end if;
  if private.is_practice_closed(p_practice_id, p_date) then
    raise exception 'Praktik libur pada tanggal ini. Pilih tanggal lain.';
  end if;
  if p_time is null then
    raise exception 'Pilih jam janji temu.';
  end if;

  -- Layanan harus yang memang ditawarkan praktik: lewat id, atau lewat nama (layanan standar profesi tidak punya id).
  if p_service_id is not null or nullif(trim(p_service_name), '') is not null then
    select o.id, o.name, o.duration_minutes into v_service_id, v_service_name, v_minutes
    from private.practice_offer(p_practice_id) o
    where (p_service_id is not null and o.id = p_service_id)
       or (p_service_id is null and o.name = trim(p_service_name))
    limit 1;
    if v_service_name is null then
      raise exception 'Layanan tidak ditemukan. Pilih layanan lain.';
    end if;
  elsif exists (select 1 from private.practice_offer(p_practice_id)) then
    raise exception 'Pilih layanan dulu.';
  end if;

  if p_health_worker_id is not null and not exists (
    select 1 from public.practice_members
    where practice_id = p_practice_id and user_id = p_health_worker_id and role in ('admin', 'nakes')
  ) then
    raise exception 'Tenaga kesehatan tidak ditemukan di praktik ini.';
  end if;

  -- Satu booking per slot: booking untuk praktik dan tanggal yang sama saling menunggu.
  perform pg_advisory_xact_lock(hashtextextended(p_practice_id::text || p_date::text, 0));

  if not exists (
    select 1 from private.practice_slots(p_practice_id, p_date, v_minutes) s
    where s.starts_at = p_time and s.available
  ) then
    raise exception 'Jam ini sudah tidak tersedia. Pilih jam lain.';
  end if;

  if (select count(*) from public.bookings
      where patient_user_id = v_uid
        and owner_id = v_owner
        and status in ('baru', 'dikonfirmasi')
        and booking_date >= v_today) >= 3 then
    raise exception 'Anda sudah punya 3 janji temu aktif di praktik ini. Batalkan salah satu atau hubungi praktik.';
  end if;

  insert into public.bookings (owner_id, patient_name, patient_phone, booking_date, booking_time, end_time,
                               service, service_id, health_worker_id, complaint, status, source, patient_user_id, booked_by)
  values (v_owner, coalesce(v_for, left(v_name, 120)), left(v_phone, 30), p_date, p_time,
          p_time + make_interval(mins => v_minutes),
          v_service_name, v_service_id, p_health_worker_id, left(nullif(trim(p_notes), ''), 500),
          'baru', 'online', v_uid,
          case when v_for is not null and lower(v_for) <> lower(v_name) then left(v_name, 120) end)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.patient_book_appointment(uuid, date, time, uuid, text, uuid, text, text) from public, anon;
grant execute on function public.patient_book_appointment(uuid, date, time, uuid, text, uuid, text, text) to authenticated;
