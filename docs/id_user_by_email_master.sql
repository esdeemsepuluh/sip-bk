-- Jalankan di project DATA INDUK (opsional). Mempercepat pencarian akun login berdasarkan email.
create or replace function public.id_user_by_email(p_email text)
returns uuid language sql security definer set search_path = auth, public as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;
revoke all on function public.id_user_by_email(text) from public, anon, authenticated;
grant execute on function public.id_user_by_email(text) to service_role;
