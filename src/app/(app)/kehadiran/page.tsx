import { halamanAdmin } from "@/lib/peran";
import { bkAdmin } from "@/lib/supabase/admin";
import { periodeAjaran } from "@/lib/periode";
import { FormPeriode, ImporKehadiran, SinkronAjunPanel } from "./Impor";
import { ajunSiap, tanggalWib } from "@/lib/ajun";

const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function Kehadiran() {
  await halamanAdmin();
  const admin = bkAdmin();
  const { data: p } = await admin.from("pengaturan_sekolah").select("*").eq("school_id", S).maybeSingle();
  const per = periodeAjaran(p);
  const { count } = await admin.from("kehadiran_harian").select("*", { count: "exact", head: true });
  const { data: akhir } = await admin.from("kehadiran_harian").select("tanggal").order("tanggal", { ascending: false }).limit(1).maybeSingle();
  return (
    <div className="panduan">
      <h1>Kehadiran</h1>
      <p>Data kehadiran tampil di Beranda siswa dengan dua pilihan: <strong>Semester ini</strong> dan <strong>T.A. ini</strong>. Catatan tersimpan: <strong>{count ?? 0}</strong>{akhir?.tanggal ? <>, terbaru tanggal {akhir.tanggal}</> : null}.</p>

      <h2>Periode</h2>
      <p>{per.diatur ? "Tanggal berikut dipakai untuk menghitung." : "Belum diatur. Sementara dipakai perkiraan (1 Juli atau 1 Januari). Isi tanggal sebenarnya:"}</p>
      <FormPeriode ta={per.ta} smt={per.smt} />

      <h2>Sinkron otomatis dari AJuN</h2>
      <p>Menyalin status harian (hadir, sakit, izin, tanpa keterangan, terlambat) dari AJuN. Berjalan otomatis tiap hari kerja pukul 11.30 WIB. Sementara itu siswa melihat status <strong>hari ini</strong> langsung dari AJuN, diperbarui tiap 30 detik.</p>
      <SinkronAjunPanel taMulai={per.ta} hariIni={tanggalWib()} siap={ajunSiap()} terakhir={p?.ajun_sync_pada ?? null} />

      <h2>Impor dari presensi (CSV)</h2>
      <p>Cadangan bila sinkron AJuN tidak dipakai. Ekspor presensi ke CSV dengan kolom: <code>NISN, Tanggal, Status, Terlambat</code>. Tanggal boleh 2026-07-14 atau 14/07/2026. Status: hadir, sakit, izin, alpa (atau H, S, I, A). Terlambat: ya atau kosong. Boleh memilih banyak berkas sekaligus. Mengimpor ulang tanggal yang sama memperbarui catatan, tidak menggandakan.</p>
      <ImporKehadiran />
    </div>
  );
}
