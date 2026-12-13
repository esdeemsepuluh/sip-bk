import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { JENIS_LAYANAN, KATEGORI, type Kategori } from "@/lib/layanan";
import { TombolCetak } from "../surat/[id]/TombolCetak";

const S = Number(process.env.SCHOOL_ID ?? 1);
const JALUR: Record<string, string> = { merah: "Prioritas (merah)", kuning: "Biasa", hijau: "Mandiri" };
const KEPUTUSAN: Record<string, string> = { selesai_daring: "Selesai daring", lanjut_daring: "Lanjut daring", tatap_muka: "Tatap muka" };
const RUJ: Record<string, string> = { terkirim: "Baru", diterima: "Diterima", sedang_ditangani: "Sedang ditangani", selesai: "Selesai" };

const pad = (n: number) => String(n).padStart(2, "0");
const tglIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export async function LaporanView({ dasar, params }: { dasar: string; params: { dari?: string; sampai?: string } }) {
  const sesi = await ambilSesi();
  if (!sesi || !["guru_bk", "kepsek", "admin", "kesiswaan"].some((p) => sesi.peran.includes(p as any))) redirect("/");
  const sb = await bkServer();
  const { data: ps } = await sb.from("pengaturan_sekolah").select("tahun_ajaran_aktif").eq("school_id", S).maybeSingle();
  const { data: sur } = await sb.from("pengaturan_surat").select("kop_gambar,nama_sekolah").eq("school_id", S).maybeSingle();

  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const th = Number((ps?.tahun_ajaran_aktif ?? `${now.getFullYear()}/`).slice(0, 4));
  const preset = {
    "Bulan ini": [tglIso(new Date(now.getFullYear(), now.getMonth(), 1)), tglIso(now)],
    "Bulan lalu": [tglIso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), tglIso(new Date(now.getFullYear(), now.getMonth(), 0))],
    "Semester gasal": [`${th}-07-01`, `${th}-12-31`], "Semester genap": [`${th + 1}-01-01`, `${th + 1}-06-30`],
  } as Record<string, string[]>;
  const dari = params.dari && /^\d{4}-\d{2}-\d{2}$/.test(params.dari) ? params.dari : preset["Bulan ini"][0];
  const sampai = params.sampai && /^\d{4}-\d{2}-\d{2}$/.test(params.sampai) ? params.sampai : preset["Bulan ini"][1];

  const { data: L, error } = await sb.rpc("laporan_agregat", { p_awal: dari, p_akhir: sampai });
  if (error || !L) return <div className="galat">Laporan belum dapat dimuat. Pastikan bk_tahap5a_dini_laporan.sql sudah dijalankan.</div>;
  const baris = (obj: Record<string, number> | null | undefined, peta?: (k: string) => string) =>
    Object.entries(obj ?? {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => <tr key={k}><td>{peta ? peta(k) : k}</td><td>{n}</td></tr>);
  const tp = (d: string) => new Date(d + "T00:00:00+07:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const K = L.konsultasi, R = L.rujukan, Y = L.layanan, P = L.pelanggaran;

  return (
    <>
      <div className="tanpa-cetak">
        <h1>Laporan layanan BK</h1>
        <p>Angka ringkas tanpa nama siswa dan tanpa isi konsultasi. Dapat dicetak atau disimpan sebagai PDF untuk laporan program BK.</p>
        <div className="baris" style={{ marginBottom: ".6rem" }}>
          {Object.entries(preset).map(([n, [a, b]]) => <a key={n} className="tombol pelan" style={{ textDecoration: "none" }} href={`${dasar}?dari=${a}&sampai=${b}`}>{n}</a>)}
        </div>
        <form method="get" className="baris" style={{ marginBottom: "1rem" }}>
          <label className="kecil">Dari <input type="date" name="dari" defaultValue={dari} /></label>
          <label className="kecil">Sampai <input type="date" name="sampai" defaultValue={sampai} /></label>
          <button className="tombol pelan" type="submit">Tampilkan</button><TombolCetak />
        </form>
      </div>

      <section className="kertas-laporan">
        {sur?.kop_gambar && <img className="kop-gambar" src={sur.kop_gambar} alt={sur.nama_sekolah} />}
        <h2 style={{ textAlign: "center", margin: ".3rem 0" }}>LAPORAN LAYANAN BIMBINGAN DAN KONSELING</h2>
        <p style={{ textAlign: "center" }}>{sur?.nama_sekolah ?? "SMK Negeri 10 Semarang"} · Tahun ajaran {ps?.tahun_ajaran_aktif}<br />Periode {tp(dari)} s.d. {tp(sampai)}</p>
        <p>Jumlah siswa aktif: <strong>{L.siswa_aktif}</strong></p>

        {K && (
          <>
            <h3>A. Konsultasi daring</h3>
            <p>Total <strong>{K.total}</strong> percakapan dari <strong>{K.siswa_unik}</strong> siswa; selesai <strong>{K.selesai}</strong>. Rata-rata waktu balasan pertama guru BK: <strong>{K.rata_jam_respon ?? "-"}</strong> jam.</p>
            <div className="dua-kolom">
              <table className="tabel"><thead><tr><th>Topik</th><th>Jumlah</th></tr></thead><tbody>{baris(K.per_kategori, (k) => KATEGORI[k as Kategori]?.label ?? k)}</tbody></table>
              <table className="tabel"><thead><tr><th>Prioritas</th><th>Jumlah</th></tr></thead><tbody>{baris(K.per_jalur, (k) => JALUR[k] ?? k)}</tbody></table>
              <table className="tabel"><thead><tr><th>Keputusan layanan</th><th>Jumlah</th></tr></thead><tbody>{baris(K.per_keputusan, (k) => KEPUTUSAN[k] ?? k)}</tbody></table>
            </div>
          </>
        )}
        {Y && (
          <>
            <h3>B. Jurnal layanan</h3>
            <p>Total <strong>{Y.total}</strong> layanan kepada <strong>{Y.siswa_unik}</strong> siswa, <strong>{Y.menit}</strong> menit.</p>
            <table className="tabel"><thead><tr><th>Jenis layanan</th><th>Jumlah</th></tr></thead><tbody>{baris(Y.per_jenis, (k) => JENIS_LAYANAN[k] ?? k)}</tbody></table>
          </>
        )}
        {R && (
          <>
            <h3>C. Rujukan dari guru wali dan wali kelas</h3>
            <p>Total <strong>{R.total}</strong> rujukan.</p>
            <div className="dua-kolom">
              <table className="tabel"><thead><tr><th>Status</th><th>Jumlah</th></tr></thead><tbody>{baris(R.per_status, (k) => RUJ[k] ?? k)}</tbody></table>
              <table className="tabel"><thead><tr><th>Urgensi</th><th>Jumlah</th></tr></thead><tbody>{baris(R.per_urgensi)}</tbody></table>
            </div>
          </>
        )}
        <h3>{K ? "D" : "A"}. Pelanggaran tata tertib dan sanksi</h3>
        <p>Total <strong>{P.total}</strong> pelanggaran oleh <strong>{P.siswa_unik}</strong> siswa.</p>
        <div className="dua-kolom">
          <table className="tabel"><thead><tr><th>Kategori</th><th>Jumlah</th></tr></thead><tbody>{baris(P.per_kategori)}</tbody></table>
          <table className="tabel"><thead><tr><th>Tahap sanksi tercapai</th><th>Siswa</th></tr></thead><tbody>{baris(L.sanksi)}</tbody></table>
        </div>
        <table className="tabel" style={{ marginTop: ".6rem" }}>
          <thead><tr><th>Jenis pelanggaran terbanyak</th><th>Jumlah</th></tr></thead>
          <tbody>{(P.jenis_terbanyak as any[]).map((j) => <tr key={j.kode}><td>{j.kode} · {j.uraian}</td><td>{j.n}</td></tr>)}</tbody>
        </table>
      </section>
    </>
  );
}
