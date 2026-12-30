-- Integrasi web NAKESA dengan aplikasi Nakesa Patient, bagian 3: data milik pasien.
--
--   1. Dokumen pasien (foto rujukan, hasil lab) di Storage, hanya bisa dibuka pemiliknya.
--   2. Praktik favorit.
--   3. Hapus akun dari dalam aplikasi (syarat Google Play dan App Store).

-- ---------------------------------------------------------------------------
-- 1. Dokumen pasien: bucket privat, satu folder per pasien, maksimal 5 MB per berkas
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('patient-documents', 'patient-documents', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Patients read their own documents" on storage.objects
  for select to authenticated
  using (bucket_id = 'patient-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Patients upload their own documents" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'patient-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.my_role() = 'PATIENT');
create policy "Patients delete their own documents" on storage.objects
  for delete to authenticated
  using (bucket_id = 'patient-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- 2. Praktik favorit
-- ---------------------------------------------------------------------------
create table public.patient_favorites (
  patient_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  practice_id uuid not null references public.practices (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (patient_id, practice_id)
);

create index patient_favorites_practice_idx on public.patient_favorites (practice_id);

alter table public.patient_favorites enable row level security;

create policy "Patients read their favorites" on public.patient_favorites
  for select to authenticated using ((select auth.uid()) = patient_id);
create policy "Patients add favorites" on public.patient_favorites
  for insert to authenticated
  with check ((select auth.uid()) = patient_id and private.my_role() = 'PATIENT'
              and practice_id in (select private.listed_practices()));
create policy "Patients remove favorites" on public.patient_favorites
  for delete to authenticated using ((select auth.uid()) = patient_id);

revoke all on public.patient_favorites from anon, authenticated;
grant select, delete on public.patient_favorites to authenticated;
grant insert (practice_id) on public.patient_favorites to authenticated;

-- Daftar favorit dengan ringkasan praktik (bentuknya sama dengan hasil patient_search_practices).
create function public.patient_list_favorites()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_patient();
begin
  return coalesce((
    select jsonb_agg(private.practice_summary(f.practice_id) order by f.created_at desc)
    from public.patient_favorites f
    join public.practices pr on pr.id = f.practice_id and pr.is_listed
    where f.patient_id = v_uid), '[]'::jsonb);
end;
$$;

revoke all on function public.patient_list_favorites() from public, anon;
grant execute on function public.patient_list_favorites() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Hapus akun pasien
-- ---------------------------------------------------------------------------
-- Yang dihapus: akun, profil, notifikasi, favorit, alamat push. Berkas di Storage dihapus aplikasi
-- lebih dulu (Supabase melarang menghapus berkas lewat SQL), dan fungsi ini memastikan sudah kosong.
-- Yang tetap ada: catatan booking di praktik (nama dan nomor yang waktu itu dikirim pasien), karena
-- itu arsip praktik. Hubungannya ke akun diputus oleh "on delete set null".
create function public.patient_delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_patient();
begin
  if exists (
    select 1 from storage.objects
    where bucket_id in ('patient-avatars', 'patient-documents')
      and (storage.foldername(name))[1] = v_uid::text
  ) then
    raise exception 'Foto atau dokumen Anda belum terhapus. Coba lagi.';
  end if;

  update public.bookings
  set status = 'batal', status_note = 'Pasien menghapus akunnya.'
  where patient_user_id = v_uid and status in ('baru', 'dikonfirmasi')
    and booking_date >= (now() at time zone 'Asia/Jakarta')::date;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.patient_delete_account() from public, anon;
grant execute on function public.patient_delete_account() to authenticated;
