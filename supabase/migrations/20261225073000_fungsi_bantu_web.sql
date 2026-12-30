-- Fungsi untuk web NAKESA (PHP) setelah kembali memakai Supabase.
--
-- Tiga pekerjaan ini menyentuh banyak baris sekaligus. Lewat REST setiap permintaan adalah transaksi
-- sendiri, jadi koneksi yang putus di tengah bisa meninggalkan data setengah jadi. Di dalam satu
-- fungsi, semuanya berhasil atau tidak sama sekali.
--
-- Semuanya "security invoker": RLS dan hak kolom pengguna tetap berlaku penuh.

-- Mengganti seluruh jadwal mingguan praktik sekaligus.
create function public.replace_practice_hours(p_hours jsonb)
returns setof public.practice_hours
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_hours is null or jsonb_typeof(p_hours) <> 'array' or jsonb_array_length(p_hours) > 50 then
    raise exception 'Jadwal tidak valid.';
  end if;

  delete from public.practice_hours where owner_id = (select auth.uid());

  insert into public.practice_hours (day_of_week, opens_at, closes_at)
  select x.day_of_week, x.opens_at, x.closes_at
  from jsonb_to_recordset(p_hours) as x (day_of_week smallint, opens_at time, closes_at time);

  return query
    select * from public.practice_hours
    where owner_id = (select auth.uid())
    order by day_of_week, opens_at;
end;
$$;

-- Mengganti semua obat di resep yang masih draft.
create function public.replace_prescription_items(p_prescription_id uuid, p_items jsonb)
returns setof public.prescription_items
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 100 then
    raise exception 'Daftar obat tidak valid.';
  end if;
  if not exists (select 1 from public.prescriptions where id = p_prescription_id and status = 'draft') then
    raise exception 'Resep yang sudah selesai atau dibatalkan tidak bisa diubah.';
  end if;

  delete from public.prescription_items where prescription_id = p_prescription_id;

  insert into public.prescription_items (prescription_id, medicine_id, dose, frequency, duration, quantity, route, instructions)
  select p_prescription_id, x.medicine_id, x.dose, x.frequency, x.duration, x.quantity, x.route, x.instructions
  from jsonb_to_recordset(p_items) as x (
    medicine_id uuid, dose text, frequency text, duration text, quantity integer, route text, instructions text);

  return query select * from public.prescription_items where prescription_id = p_prescription_id order by created_at, id;
end;
$$;

-- Saldo kas sebelum tanggal tertentu, dihitung di database (tanpa mengunduh semua transaksi).
create function public.transaction_balance(p_before date)
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(case when kind = 'masuk' then amount else -amount end), 0)::bigint
  from public.transactions
  where owner_id = (select auth.uid()) and occurred_on < p_before;
$$;

revoke all on function public.replace_practice_hours(jsonb), public.replace_prescription_items(uuid, jsonb),
  public.transaction_balance(date) from public, anon;
grant execute on function public.replace_practice_hours(jsonb), public.replace_prescription_items(uuid, jsonb),
  public.transaction_balance(date) to authenticated;
