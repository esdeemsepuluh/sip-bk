-- Arsip ketidakhadiran per siswa per semester. Jalankan sekali di SQL Editor proyek SIP-BK.
create table if not exists public.kehadiran_arsip (
  school_id int not null default 1,
  murid_id bigint not null,          -- sengaja tanpa foreign key: arsip tetap ada walau data murid berubah
  tahun_ajaran text not null,        -- contoh 2026-2027
  semester text not null check (semester in ('GASAL','GENAP')),
  nama text, rombel text,
  hari jsonb not null default '[]',
  terkunci boolean not null default false,
  disimpan_pada timestamptz not null default now(),
  primary key (school_id, murid_id, tahun_ajaran, semester)
);
alter table public.kehadiran_arsip enable row level security;  -- tanpa policy: hanya server (service role)

create or replace function public.tolak_ubah_arsip() returns trigger language plpgsql as $$
begin
  if old.terkunci then raise exception 'Arsip kehadiran sudah dikunci'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists arsip_terkunci on public.kehadiran_arsip;
create trigger arsip_terkunci before update or delete on public.kehadiran_arsip
for each row execute function public.tolak_ubah_arsip();
