import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";
import { ubahSanksi, putusKeberatan } from "./actions";

export default async function Sanksi({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !["kesiswaan", "admin", "guru_bk"].some((p) => sesi.peran.includes(p as any))) redirect("/");
  const { ok, e } = await searchParams;
  const sb = await bkServer();
  const [{ data: sanksi }, { data: keberatan }] = await Promise.all([
    sb.from("sanksi_murid").select("id,status,poin_saat_dicapai,dicapai_pada,catatan,murid:murid_id(nama,master_murid_id,foto_versi,rombel:rombel_id(nama)),tahap:tahap_id(nama_tahap,tindakan,perlu_keputusan_manusia)")
      .in("status", ["menunggu", "diproses"]).order("dicapai_pada").limit(200),
    sb.from("pelanggaran_murid").select("id,tanggal,poin,alasan_keberatan,murid:murid_id(nama,master_murid_id,foto_versi),tt:tata_tertib_id(kode,uraian)").eq("status", "ditinjau").order("id").limit(100),
  ]);
  return (
    <>
      <h1>Sanksi dan keberatan</h1>
      <p>Sistem hanya <strong>mencatat</strong> saat siswa mencapai ambang poin. Pelaksanaan (peringatan, pemanggilan orang tua, surat) dilakukan manusia, lalu statusnya diperbarui di sini.</p>
      {ok && <div className="info">Perubahan tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      <h2 style={{ marginTop: "1.5rem" }}>Menunggu tindak lanjut ({(sanksi ?? []).length})</h2>
      <table className="tabel">
        <thead><tr><th>Siswa</th><th>Tahap</th><th>Poin</th><th>Tindak lanjut</th></tr></thead>
        <tbody>
          {(sanksi ?? []).length === 0 && <tr><td colSpan={4}>Tidak ada.</td></tr>}
          {(sanksi ?? []).map((s: any) => (
            <tr key={s.id}>
              <td><Avatar sebaris jenis="murid" id={s.murid?.master_murid_id} versi={s.murid?.foto_versi} nama={s.murid?.nama ?? ""} ukuran={28} />{s.murid?.nama}<br /><small>{s.murid?.rombel?.nama}</small></td>
              <td><strong>{s.tahap?.nama_tahap}</strong> ({s.status})<br /><small>{s.tahap?.tindakan}</small>
                {s.tahap?.perlu_keputusan_manusia && <><br /><small style={{ color: "var(--merah)" }}>Keputusan akhir oleh kepala sekolah bersama kesiswaan dan guru BK.</small></>}</td>
              <td>{s.poin_saat_dicapai}</td>
              <td>
                <form action={ubahSanksi}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="berat" value={s.tahap?.perlu_keputusan_manusia ? "1" : "0"} />
                  <textarea name="catatan" rows={2} defaultValue={s.catatan ?? ""} placeholder="Catatan tindak lanjut" aria-label="Catatan" style={{ width: "100%", padding: ".4rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
                  <div className="baris" style={{ marginTop: ".4rem" }}>
                    {s.status === "menunggu" && <button className="tombol pelan" name="status" value="diproses" type="submit">Mulai diproses</button>}
                    <button className="tombol tombol-auto" name="status" value="selesai" type="submit">Tandai selesai</button>
                    <a className="tombol pelan" style={{ textDecoration: "none" }} href={`/surat/baru?sanksi=${s.id}`}>Buat surat</a>
                  </div>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ marginTop: "2rem" }}>Keberatan siswa ({(keberatan ?? []).length})</h2>
      <table className="tabel">
        <thead><tr><th>Siswa</th><th>Pelanggaran</th><th>Alasan siswa</th><th>Putusan</th></tr></thead>
        <tbody>
          {(keberatan ?? []).length === 0 && <tr><td colSpan={4}>Tidak ada.</td></tr>}
          {(keberatan ?? []).map((k: any) => (
            <tr key={k.id}>
              <td><Avatar sebaris jenis="murid" id={k.murid?.master_murid_id} versi={k.murid?.foto_versi} nama={k.murid?.nama ?? ""} ukuran={24} />{k.murid?.nama}</td><td>{k.tt?.kode} · {k.tt?.uraian} ({k.poin} poin, {k.tanggal})</td><td>{k.alasan_keberatan}</td>
              <td>
                <form action={putusKeberatan}>
                  <input type="hidden" name="id" value={k.id} />
                  <input name="alasan" placeholder="Dasar putusan" aria-label="Dasar putusan" style={{ width: "100%", padding: ".4rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
                  <div className="baris" style={{ marginTop: ".4rem" }}>
                    <button className="tombol pelan" name="putusan" value="aktif" type="submit">Pertahankan</button>
                    <button className="tombol tombol-auto" name="putusan" value="dibatalkan" type="submit">Batalkan pelanggaran</button>
                  </div>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
