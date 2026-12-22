import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";
import { JENIS_LAYANAN } from "@/lib/layanan";
import { simpanJurnal } from "./actions";
import { CentangSemua } from "./CentangSemua";
import { TombolCetak } from "../surat/[id]/TombolCetak";

const f = { width: "100%", padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" } as const;

export default async function JurnalLayanan({ searchParams }: { searchParams: Promise<{ bulan?: string; rombel?: string; ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) redirect("/");
  const hariIni = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const { bulan: b, rombel, ok, e } = await searchParams;
  const bulan = b && /^\d{4}-\d{2}$/.test(b) ? b : hariIni.slice(0, 7);
  const [th, bl] = bulan.split("-").map(Number);
  const awal = `${bulan}-01`, akhir = bl === 12 ? `${th + 1}-01-01` : `${th}-${String(bl + 1).padStart(2, "0")}-01`;
  const sb = await bkServer();

  // Rombel penugasan guru BK ini
  const { data: g } = await sb.from("guru").select("id,nama").eq("user_id", sesi.user.id).maybeSingle();
  const { data: pn } = g ? await sb.from("penugasan_bk").select("rombel_id").eq("guru_id", g.id).eq("aktif", true) : { data: [] as any[] };
  const rid = [...new Set((pn ?? []).map((x: any) => x.rombel_id))];
  const { data: rb } = rid.length ? await sb.from("rombel").select("id,nama").in("id", rid).order("nama") : { data: [] as any[] };
  const pilih = Number(rombel) || rb?.[0]?.id;
  const { data: siswa } = pilih ? await sb.from("murid").select("id,nama,master_murid_id,foto_versi").eq("rombel_id", pilih).eq("status", "aktif").order("nama").limit(200) : { data: [] as any[] };

  const { data } = await sb.from("catatan_bk")
    .select("id,tiket_id,murid_id,jenis_layanan,tanggal_layanan,durasi_menit,identifikasi,tindakan,tindak_lanjut,murid:murid_id(nama,master_murid_id,foto_versi,rombel:rombel_id(nama))")
    .gte("tanggal_layanan", awal).lt("tanggal_layanan", akhir).order("tanggal_layanan", { ascending: false }).order("id", { ascending: false }).limit(500);
  const baris = data ?? [];
  const perJenis = new Map<string, number>();
  baris.forEach((r: any) => perJenis.set(r.jenis_layanan, (perJenis.get(r.jenis_layanan) ?? 0) + 1));
  const siswaUnik = new Set(baris.map((r: any) => r.murid_id)).size;
  const menit = baris.reduce((a: number, r: any) => a + (r.durasi_menit ?? 0), 0);
  const tgl = (d: string) => new Date(d + "T00:00:00+07:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  const namaBulan = new Date(`${bulan}-01T00:00:00+07:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

  return (
    <>
      <h1>Jurnal layanan BK</h1>
      <p>Catatan layanan Anda (rahasia, hanya terlihat guru BK pada rombel penugasannya). Layanan daring dari konsultasi tercatat di sini juga bila Anda menulis Catatan layanan pada percakapan.</p>
      {ok && <div className="info tanpa-cetak">{ok} catatan tersimpan.</div>}
      {e && <div className="galat tanpa-cetak" role="alert">{e}</div>}

      <details className="tanpa-cetak" open={!baris.length || !!e} style={{ margin: "1rem 0" }}>
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>Catat layanan baru (tatap muka, kelompok, klasikal, orang tua)</summary>
        {rb && rb.length ? (
          <>
            <form method="get" className="baris" style={{ margin: ".8rem 0" }}>
              <input type="hidden" name="bulan" value={bulan} />
              <label className="kecil">Rombel <select name="rombel" defaultValue={pilih} style={{ ...f, width: "auto" }}>{rb.map((r: any) => <option key={r.id} value={r.id}>{r.nama}</option>)}</select></label>
              <button className="tombol pelan" type="submit">Tampilkan siswa</button>
            </form>
            <form action={simpanJurnal} style={{ maxWidth: 760 }}>
              <input type="hidden" name="rombel" value={pilih} />
              <fieldset style={{ border: "1px solid var(--garis)", borderRadius: 6, background: "var(--putih)", padding: ".6rem 1rem", marginBottom: ".8rem" }}>
                <legend>Siswa yang dilayani ({(siswa ?? []).length})</legend>
                <CentangSemua target="murid" />
                <div style={{ columns: "220px", fontSize: ".92rem" }}>
                  {(siswa ?? []).map((s: any) => <label key={s.id} style={{ display: "flex", alignItems: "center", gap: ".5rem", marginBottom: ".3rem" }}><input type="checkbox" name="murid" value={s.id} /><Avatar jenis="murid" id={s.master_murid_id} versi={s.foto_versi} nama={s.nama} ukuran={32} /><span>{s.nama}</span></label>)}
                </div>
              </fieldset>
              <div className="baris" style={{ marginBottom: ".8rem" }}>
                <select name="jenis" required defaultValue="" style={{ ...f, width: "16rem" }} aria-label="Jenis layanan">
                  <option value="" disabled>Jenis layanan…</option>{Object.entries(JENIS_LAYANAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <label className="kecil">Tanggal <input type="date" name="tanggal" defaultValue={hariIni} max={hariIni} required /></label>
                <label className="kecil">Durasi (menit) <input type="number" name="durasi" min={1} max={600} style={{ ...f, width: "6rem" }} /></label>
              </div>
              {[["identifikasi", "Identifikasi masalah / topik"], ["tindakan", "Tindakan yang dilakukan"], ["tindak_lanjut", "Rencana tindak lanjut"], ["isi_rahasia", "Catatan rahasia (tidak ikut unduhan dan cetak)"]].map(([n, l]) => (
                <div className="bidang" key={n}><label htmlFor={`j_${n}`}>{l}</label><textarea id={`j_${n}`} name={n} rows={2} style={f} /></div>
              ))}
              <button className="tombol tombol-auto" type="submit">Simpan jurnal</button>
              <p><small>Untuk layanan kelompok atau klasikal, centang semua siswa yang hadir: satu catatan dibuat untuk tiap siswa.</small></p>
            </form>
          </>
        ) : <p>Anda belum memiliki penugasan rombel. Minta admin mengisinya di menu Penugasan guru BK.</p>}
      </details>

      <h2>Rekap {namaBulan}</h2>
      <form method="get" className="baris tanpa-cetak" style={{ marginBottom: ".8rem" }}>
        <label className="kecil">Bulan <input type="month" name="bulan" defaultValue={bulan} /></label>
        <button className="tombol pelan" type="submit">Tampilkan</button>
        <a className="tombol pelan" style={{ textDecoration: "none" }} href={`/catatan-bk/csv?bulan=${bulan}`}>Unduh CSV</a>
        <TombolCetak />
      </form>
      <p><strong>{baris.length}</strong> layanan · <strong>{siswaUnik}</strong> siswa · <strong>{menit}</strong> menit tercatat.{" "}
        {[...perJenis].map(([k, n]) => `${JENIS_LAYANAN[k] ?? k}: ${n}`).join(" · ")}</p>

      <table className="tabel">
        <thead><tr><th>Tanggal</th><th>Siswa</th><th>Jenis layanan</th><th>Menit</th><th>Identifikasi dan tindak lanjut</th></tr></thead>
        <tbody>
          {baris.length === 0 && <tr><td colSpan={5}>Belum ada catatan pada bulan ini.</td></tr>}
          {baris.map((r: any) => (
            <tr key={r.id}>
              <td>{tgl(r.tanggal_layanan)}</td><td><Avatar sebaris jenis="murid" id={r.murid?.master_murid_id} versi={r.murid?.foto_versi} nama={r.murid?.nama ?? ""} ukuran={28} />{r.murid?.nama}<br /><small>{r.murid?.rombel?.nama}</small></td>
              <td>{JENIS_LAYANAN[r.jenis_layanan]}{r.tiket_id ? <><br /><small>daring · <Link href={`/antrean/${r.tiket_id}`}>buka</Link></small></> : null}</td>
              <td>{r.durasi_menit ?? "-"}</td>
              <td>{r.identifikasi}{r.tindak_lanjut ? <><br /><small>Tindak lanjut: {r.tindak_lanjut}</small></> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="tanpa-cetak"><small>Catatan yang sudah tersimpan tidak dapat diubah atau dihapus agar jurnal tetap dapat dipertanggungjawabkan. Koreksi dapat ditulis sebagai catatan baru.</small></p>
    </>
  );
}
