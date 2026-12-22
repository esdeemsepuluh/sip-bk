import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";
import { petaFotoMurid } from "@/lib/foto/peta";
import { semua } from "@/lib/sync/master";
import { nilaiDini, type BarisDini } from "@/lib/dini";
import { tandaiDijangkau } from "./actions";

const HARI_SEMBUNYI = 14;

export default async function PeringatanDini({ searchParams }: { searchParams: Promise<{ semua?: string; rombel?: string; ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || sesi.peran.includes("siswa")) redirect("/");
  const { semua: tampilSemua, rombel, ok, e } = await searchParams;
  const sb = await bkServer();
  const bk = sesi.peran.includes("guru_bk");

  const data = (await semua(sb, "v_peringatan_dini", "murid_id,nama,rombel_id,poin,pelanggaran_14h,alpa_tahun,terlambat_30h,konsultasi_30h,merah_30h,rujukan_terbuka,terakhir_dijangkau,alpa_presensi_30h,hari_tercatat_30h,sakit_izin_30h,telat_presensi_30h")) as BarisDini[];
  const { data: rb } = await sb.from("rombel").select("id,nama").eq("aktif", true).order("nama").limit(1000);
  const namaRombel = new Map((rb ?? []).map((r: any) => [r.id, r.nama]));
  const batas = Date.now() - HARI_SEMBUNYI * 86400000;
  const nilai = data.map((b) => ({ b, ...nilaiDini(b) }))
    .filter((x) => x.skor >= (tampilSemua ? 1 : 3))
    .filter((x) => !rombel || String(x.b.rombel_id) === rombel)
    .map((x) => ({ ...x, disembunyi: !!x.b.terakhir_dijangkau && new Date(x.b.terakhir_dijangkau).getTime() > batas }))
    .sort((a, b) => b.skor - a.skor);
  const tampil = nilai.filter((x) => !x.disembunyi);
  const tertunda = nilai.length - tampil.length;
  const fotoMurid = await petaFotoMurid(sb, tampil.map((x) => x.b.murid_id as number));
  const tgl = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

  return (
    <>
      <h1>Peringatan dini</h1>
      <p>Daftar siswa yang sebaiknya <strong>dijangkau lebih dulu</strong>. Ini hanya indikasi dari data yang tercatat di SIP-BK, bukan penilaian atau label terhadap siswa. Mulailah dengan pendekatan yang hangat, bukan menghukum.</p>
      {!bk && <p><small>Anda melihat indikasi dari data yang menjadi kewenangan Anda (poin, pelanggaran, rujukan). Data konsultasi hanya terlihat guru BK.</small></p>}
      <p><small>Kehadiran 30 hari terakhir diambil dari presensi AJuN bila datanya sudah disinkronkan; bila belum, ketidakhadiran dihitung dari pelanggaran "tidak masuk tanpa keterangan" yang dicatat. Nilai belum dipakai.</small></p>
      {ok && <div className="info">Tersimpan. Siswa disembunyikan {HARI_SEMBUNYI} hari dari daftar ini.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      <form method="get" className="baris" style={{ margin: "1rem 0" }}>
        <label className="kecil">Rombel <select name="rombel" defaultValue={rombel ?? ""} style={{ padding: ".4rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }}>
          <option value="">Semua</option>{(rb ?? []).map((r: any) => <option key={r.id} value={r.id}>{r.nama}</option>)}</select></label>
        <label className="kecil"><input type="checkbox" name="semua" value="1" defaultChecked={!!tampilSemua} /> tampilkan juga indikasi ringan</label>
        <button className="tombol pelan" type="submit">Terapkan</button>
      </form>
      <p><strong>{tampil.length}</strong> siswa{tertunda > 0 ? <> · {tertunda} sudah dijangkau (disembunyikan {HARI_SEMBUNYI} hari)</> : null}</p>

      <table className="tabel">
        <thead><tr><th>Siswa</th><th>Indikasi</th><th>Tindak lanjut</th></tr></thead>
        <tbody>
          {tampil.length === 0 && <tr><td colSpan={3}>Tidak ada indikasi yang perlu dijangkau saat ini.</td></tr>}
          {tampil.map(({ b, alasan, tingkat }) => (
            <tr key={b.murid_id}>
              <td><Avatar sebaris jenis="murid" id={fotoMurid.get(b.murid_id as number)?.master_murid_id} versi={fotoMurid.get(b.murid_id as number)?.foto_versi} nama={b.nama} ukuran={28} />{b.nama}<br /><small>{namaRombel.get(b.rombel_id as number)}</small><br />
                <small>Poin pelanggaran: <strong>{b.poin}</strong></small><br />
                <span className={tingkat === "tinggi" ? "lencana merah" : tingkat === "sedang" ? "lencana kuning" : "lencana"}>{tingkat}</span></td>
              <td><ul style={{ margin: 0, paddingLeft: "1.1rem" }}>{alasan.map((a, i) => <li key={i}>{a}</li>)}</ul>
                {b.terakhir_dijangkau && <small>Terakhir dijangkau {tgl(b.terakhir_dijangkau)}</small>}</td>
              <td>
                <form action={tandaiDijangkau}>
                  <input type="hidden" name="murid" value={b.murid_id} />
                  <input name="catatan" placeholder="Catatan singkat (opsional)" aria-label={`Catatan untuk ${b.nama}`} style={{ width: "100%", padding: ".4rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
                  <button className="tombol pelan" style={{ marginTop: ".3rem" }} type="submit">Sudah dijangkau</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
