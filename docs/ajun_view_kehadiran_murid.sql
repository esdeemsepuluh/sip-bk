-- Jalankan di SQL Editor project AJuN (BUKAN project BK / Master).
-- Membuat view kehadiran harian per murid dari tabel presensi (records JSON per jam pelajaran),
-- dengan logika yang sama seperti aplikasi Rekap Kehadiran Wali Kelas:
--   H di jam mana pun        -> hadir (terlambat bila H pertama bukan di jam pertama yang tercatat)
--   tanpa H, ada S / ada I   -> sakit / izin
--   tanpa H/S/I              -> alpa, tetapi hari ini baru dianggap alpa setelah pukul 09:59 WIB
--   rekap_konfirmasi.ubah_ke -> alpa bisa diubah wali kelas menjadi sakit / izin
--   murid_pkl                -> hari PKL tidak dihitung
-- Sudah dicocokkan dengan skema AJuN (murid.master_murid_id uuid, presensi.records jsonb, dst).

create or replace view public.v_kehadiran_murid_harian as
with obs as (
  -- format baru: satu baris per jam pelajaran, records = [{studentId, status}]
  select p.school_id, p.tanggal::date as tanggal, p.jam_ke,
         (r.elem ->> 'studentId') as murid_id, (r.elem ->> 'status') as status
  from public.presensi p
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(p.records) = 'array' then p.records else '[]'::jsonb end
  ) as r(elem)
  union all
  -- format lama: satu baris per murid (murid_id + status_hadir), hanya bila records kosong
  select p.school_id, p.tanggal::date, p.jam_ke, p.murid_id::text, upper(left(trim(p.status_hadir), 1))
  from public.presensi p
  where p.murid_id is not null and p.status_hadir is not null
    and (p.records is null or jsonb_typeof(p.records) <> 'array' or jsonb_array_length(p.records) = 0)
),
harian as (
  select school_id, murid_id, tanggal,
         bool_or(status = 'H') as ada_h, bool_or(status = 'S') as ada_s, bool_or(status = 'I') as ada_i,
         min(jam_ke) as jam_pertama,
         min(jam_ke) filter (where status = 'H') as jam_h_pertama
  from obs
  where murid_id is not null
  group by school_id, murid_id, tanggal
),
waktu as (
  select (now() at time zone 'Asia/Jakarta')::date as hari_ini,
         (now() at time zone 'Asia/Jakarta')::time as jam_kini
),
hitung as (
  select h.*, m.master_murid_id,
         case
           when h.ada_h then 'hadir'
           when h.ada_s then 'sakit'
           when h.ada_i then 'izin'
           when h.tanggal < w.hari_ini or w.jam_kini >= time '09:59' then
             coalesce(case k.ubah_ke when 'S' then 'sakit' when 'I' then 'izin' end, 'alpa')
           else 'menunggu'
         end as status,
         (h.ada_h and h.jam_h_pertama is not null and h.jam_pertama is not null and h.jam_h_pertama > h.jam_pertama) as terlambat
  from harian h
  join public.murid m on m.id::text = h.murid_id and m.school_id::text = h.school_id::text
  cross join waktu w
  left join public.rekap_konfirmasi k
         on k.school_id::text = h.school_id::text and k.murid_id::text = h.murid_id and k.tanggal::date = h.tanggal
  where not exists (
    select 1 from public.murid_pkl pk
    where pk.school_id::text = h.school_id::text and pk.murid_id::text = h.murid_id
      and pk.tanggal_mulai::date <= h.tanggal and (pk.tanggal_selesai is null or pk.tanggal_selesai::date >= h.tanggal)
  )
)
select school_id, master_murid_id, tanggal, status, terlambat
from hitung
where master_murid_id is not null;

-- Hanya server SIP-BK (kunci service role) yang boleh membaca. JANGAN beri akses ke anon/authenticated.
revoke all on public.v_kehadiran_murid_harian from anon, authenticated;
grant select on public.v_kehadiran_murid_harian to service_role;

-- Percepat pembacaan presensi per tanggal (aman dijalankan ulang)
create index if not exists idx_presensi_school_tanggal on public.presensi (school_id, tanggal);

-- ===== Query verifikasi (jalankan satu per satu sebelum membuat view) =====
-- select column_name, data_type from information_schema.columns where table_schema='public' and table_name in ('murid','presensi','rekap_konfirmasi','murid_pkl') order by table_name, ordinal_position;
-- Setelah view dibuat:
-- select status, count(*) from public.v_kehadiran_murid_harian where school_id::text = '1' and tanggal >= '2026-12-01' group by 1;
