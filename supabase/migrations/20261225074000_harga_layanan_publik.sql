-- Kisaran harga layanan untuk halaman publik /layanan/ (tanpa login).
--
-- Hanya layanan aktif dari praktik yang sengaja ditampilkan pemiliknya di aplikasi Nakesa Patient (is_listed).
-- Hasilnya digabung per nama layanan dan tidak menyebut nama praktik.

create function public.public_service_prices()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.jumlah_praktik desc, x.nama), '[]'::jsonb)
  from (
    select
      min(s.name)                                  as nama,
      array_agg(distinct f.label order by f.label) as profesi,
      count(distinct p.id)                         as jumlah_praktik,
      min(s.price)                                 as harga,       -- null = tidak ada praktik yang mencantumkan harga
      max(s.price)                                 as harga_maks,
      min(s.duration_minutes)                      as durasi_menit
    from public.practice_services s
    join public.practices p on p.id = s.practice_id
    join public.profiles o on o.id = p.owner_id
    join public.professions f on f.key = o.profession
    where s.is_active and p.is_listed
    group by lower(btrim(s.name))
    order by count(distinct p.id) desc, min(s.name)
    limit 60
  ) x;
$$;

comment on function public.public_service_prices() is
  'Kisaran harga dan durasi layanan dari semua praktik yang tampil di Nakesa Patient, untuk halaman publik /layanan/.';

revoke all on function public.public_service_prices() from public;
grant execute on function public.public_service_prices() to anon, authenticated;
