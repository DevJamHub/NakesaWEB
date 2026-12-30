-- Untuk tenaga kesehatan, dipakai web NAKESA dan mode nakes di aplikasi Nakesa Patient:
--
--   practice_booking_slots()       jam kosong untuk memindahkan satu booking
--   practice_reschedule_booking()  memindahkan booking; pasien otomatis diberi tahu (trigger bookings_notify_patient)
--   practice_app_patients()        pasien yang pernah membuat janji di praktik ini lewat aplikasi
--   practice_send_message()        push jarak jauh dari praktik ke satu pasien
--
-- Siapa yang boleh: hanya anggota klinis praktik (admin / nakes), dan hanya untuk booking serta pasien praktiknya.

-- Booking milik praktik yang sedang login, atau error.
create function private.my_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
begin
  select b.* into v_booking
  from public.bookings b
  join public.practices p on p.owner_id = b.owner_id
  where b.id = p_booking_id and p.id in (select private.my_clinical_practices());
  if not found then
    raise exception 'Booking tidak ditemukan.';
  end if;
  return v_booking;
end;
$$;

-- Lama satu booking dalam menit (dari jam selesainya, layanannya, atau 30 menit).
create function private.booking_minutes(p_booking public.bookings)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    nullif(extract(epoch from (p_booking.end_time - p_booking.booking_time))::integer / 60, 0),
    (select s.duration_minutes from public.practice_services s where s.id = p_booking.service_id),
    30);
$$;

create function public.practice_booking_slots(p_booking_id uuid, p_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings := private.my_booking(p_booking_id);
  v_today   date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_date is null or p_date < v_today or p_date > v_today + 60 then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'start', to_char(s.starts_at, 'HH24:MI'), 'end', to_char(s.ends_at, 'HH24:MI'), 'available', s.available)
           order by s.starts_at)
    from public.practices p
    cross join lateral private.practice_slots(p.id, p_date, private.booking_minutes(v_booking), v_booking.id) s
    where p.owner_id = v_booking.owner_id), '[]'::jsonb);
end;
$$;

create function public.practice_reschedule_booking(p_booking_id uuid, p_date date, p_time time)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking  public.bookings := private.my_booking(p_booking_id);
  v_minutes  integer := private.booking_minutes(v_booking);
  v_now      timestamp := now() at time zone 'Asia/Jakarta';
  v_practice uuid;
begin
  if v_booking.status not in ('baru', 'dikonfirmasi') then
    raise exception 'Booking yang sudah selesai atau dibatalkan tidak bisa dipindah.';
  end if;
  if p_date is null or p_date < v_now::date or p_date > v_now::date + 60 then
    raise exception 'Pilih tanggal antara hari ini dan 60 hari ke depan.';
  end if;
  if p_time is null then
    raise exception 'Pilih jam yang baru.';
  end if;
  if (p_date, p_time) is not distinct from (v_booking.booking_date, v_booking.booking_time) then
    raise exception 'Jadwalnya masih sama. Pilih tanggal atau jam lain.';
  end if;
  if p_date + p_time <= v_now then
    raise exception 'Jam yang dipilih sudah lewat. Pilih jam lain.';
  end if;

  select id into v_practice from public.practices where owner_id = v_booking.owner_id;
  if private.is_practice_closed(v_practice, p_date) then
    raise exception 'Praktik libur pada tanggal ini. Pilih tanggal lain.';
  end if;

  -- Antre dengan pasien lain yang sedang memesan di tanggal yang sama.
  perform pg_advisory_xact_lock(hashtextextended(v_practice::text || p_date::text, 0));

  if exists (select 1 from public.practice_hours where owner_id = v_booking.owner_id) and not exists (
    select 1 from private.practice_slots(v_practice, p_date, v_minutes, p_booking_id) s
    where s.starts_at = p_time and s.available
  ) then
    raise exception 'Jam ini sudah terisi atau di luar jadwal praktik. Pilih jam lain.';
  end if;

  update public.bookings
  set booking_date = p_date, booking_time = p_time, end_time = p_time + make_interval(mins => v_minutes),
      status = 'dikonfirmasi' -- memindahkan booking baru berarti praktik menerimanya di jam itu
  where id = p_booking_id;
end;
$$;

-- Pasien yang punya akun Nakesa Patient dan pernah membuat janji di praktik ini.
create function public.practice_app_patients()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.next_date nulls last, x.full_name), '[]'::jsonb)
  from (
    select p.id, p.full_name, pp.phone,
           count(*) filter (where b.status = 'selesai')                                   as visits,
           max(b.booking_date) filter (where b.status = 'selesai')                        as last_visit,
           min(b.booking_date) filter (where b.status in ('baru', 'dikonfirmasi')
             and b.booking_date >= (now() at time zone 'Asia/Jakarta')::date)             as next_date,
           exists (select 1 from public.push_tokens t
                   where t.user_id = p.id and t.updated_at > now() - interval '90 days')  as can_push
    from public.bookings b
    join public.practices pr on pr.owner_id = b.owner_id and pr.id in (select private.my_clinical_practices())
    join public.profiles p on p.id = b.patient_user_id
    left join public.patient_profiles pp on pp.id = p.id
    where b.status <> 'ditolak'
      and b.booking_date >= (now() at time zone 'Asia/Jakarta')::date - 180
    group by p.id, p.full_name, pp.phone
  ) x;
$$;

-- Push jarak jauh dari praktik ke satu pasien. p_booking_id (boleh kosong): janji yang dibuka saat push diketuk.
-- Mengembalikan {"id", "pushed"}; pushed = false kalau pasien belum mengizinkan notifikasi di HP-nya
-- (pesannya tetap muncul di aplikasi).
create function public.practice_send_message(p_patient_id uuid, p_body text, p_booking_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_body     text := trim(p_body);
  v_owner    uuid;
  v_practice text;
  v_id       uuid;
begin
  if coalesce(v_body, '') = '' then
    raise exception 'Tulis pesannya dulu.';
  end if;
  if char_length(v_body) > 200 then
    raise exception 'Pesan paling banyak 200 huruf.';
  end if;

  -- Akses ke pasien = pernah membuat janji di praktik ini dalam 180 hari terakhir (atau yang akan datang).
  select pr.owner_id, pr.name into v_owner, v_practice
  from public.practices pr
  join public.bookings b on b.owner_id = pr.owner_id
  where pr.id in (select private.my_clinical_practices())
    and b.patient_user_id = p_patient_id
    and b.status <> 'ditolak'
    and b.booking_date >= (now() at time zone 'Asia/Jakarta')::date - 180
    and (p_booking_id is null or b.id = p_booking_id)
  limit 1;
  if v_owner is null then
    raise exception 'Pasien ini belum punya janji temu di praktik Anda lewat aplikasi Nakesa Patient.';
  end if;

  -- Penahan spam: 10 pesan per pasien dan 200 pesan per praktik dalam sehari.
  perform pg_advisory_xact_lock(hashtextextended('pesan' || v_uid::text, 0));
  if (select count(*) from public.notifications
      where sender_id = v_uid and user_id = p_patient_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Pasien ini sudah menerima 10 pesan hari ini. Hubungi lewat telepon atau WhatsApp.';
  end if;
  if (select count(*) from public.notifications
      where sender_id = v_uid and created_at > now() - interval '1 day') >= 200 then
    raise exception 'Batas 200 pesan per hari sudah tercapai.';
  end if;

  v_id := private.add_notification(p_patient_id, 'pesan', 'Pesan dari ' || left(v_practice, 100), v_body, p_booking_id,
    case when p_booking_id is null then '/notifikasi' else '/janji/' || p_booking_id::text end, v_uid);

  return jsonb_build_object('id', v_id, 'pushed', exists (
    select 1 from public.push_tokens where user_id = p_patient_id and updated_at > now() - interval '90 days'));
end;
$$;

revoke all on function private.my_booking(uuid), private.booking_minutes(public.bookings) from public, anon, authenticated;
revoke all on function public.practice_booking_slots(uuid, date), public.practice_reschedule_booking(uuid, date, time),
  public.practice_app_patients(), public.practice_send_message(uuid, text, uuid) from public, anon;
grant execute on function public.practice_booking_slots(uuid, date), public.practice_reschedule_booking(uuid, date, time),
  public.practice_app_patients(), public.practice_send_message(uuid, text, uuid) to authenticated;
