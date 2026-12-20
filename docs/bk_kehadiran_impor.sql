-- Tahap 6b: impor kehadiran dan periode "T.A. ini" / "Semester ini".
-- Jalankan sekali di SQL Editor proyek BK. Aman diulang.

-- 1) Tanggal awal tahun ajaran dan semester (diatur admin di menu Kehadiran)
alter table public.pengaturan_sekolah add column if not exists ta_mulai date;
alter table public.pengaturan_sekolah add column if not exists semester_mulai date;

-- 2) Pastikan kolom yang dipakai impor ada, dan satu baris per siswa per tanggal
alter table public.kehadiran_harian add column if not exists school_id int default 1;
alter table public.kehadiran_harian add column if not exists terlambat boolean default false;
create unique index if not exists kehadiran_harian_murid_tanggal_uq on public.kehadiran_harian (murid_id, tanggal);

-- 3) Sinkron AJuN: penautan murid dan waktu sinkron terakhir
alter table public.murid add column if not exists ajun_id text;
alter table public.pengaturan_sekolah add column if not exists ajun_sync_pada timestamptz;
