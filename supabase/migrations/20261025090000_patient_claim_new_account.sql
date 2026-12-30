-- Mencatat fungsi yang sudah ada di database Supabase tetapi belum pernah punya file migrasi.
-- Isinya disalin apa adanya dari database, jadi menjalankan file ini tidak mengubah perilaku apa pun.
--
-- Dipakai kalau suatu saat aplikasi pasien memakai login Google: akun yang baru saja dibuat lewat
-- penyedia sosial (bukan email) boleh "mengaku" sebagai pasien dalam 15 menit pertama.

CREATE OR REPLACE FUNCTION public.patient_claim_new_account()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_provider text;
  v_created  timestamptz;
begin
  select u.raw_app_meta_data ->> 'provider', u.created_at
    into v_provider, v_created
    from auth.users u
   where u.id = auth.uid();

  if not found then
    raise exception 'Silakan masuk dulu.';
  end if;

  if exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'PATIENT') then
    return; -- already a patient
  end if;

  -- Only an account made a moment ago by Google (or another social provider), that does not
  -- run a practice in Nakesa Pro. Email accounts chose their app when they signed up.
  if coalesce(v_provider, 'email') = 'email'
     or v_created < now() - interval '15 minutes'
     or exists (select 1 from public.practices pr where pr.owner_id = auth.uid()) then
    raise exception 'Akun ini terdaftar sebagai tenaga kesehatan di Nakesa Pro. Untuk Nakesa Patient, daftar dengan email lain.';
  end if;

  update public.profiles set role = 'PATIENT' where id = auth.uid();
end;
$function$;

revoke all on function public.patient_claim_new_account() from public, anon;
grant execute on function public.patient_claim_new_account() to authenticated;
