import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { ALASAN, NAMA_JENIS, type JenisSurat } from "@/lib/surat";
import { buatSurat } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);
const f = { padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit", width: "100%" } as const;

export default async function SuratBaru({ searchParams }: { searchParams: Promise<{ sanksi?: string; murid?: string; rombel?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  const peran = sesi?.peran ?? [];
  if (!sesi || !["kesiswaan", "admin", "guru_bk", "wali_kelas"].some((p) => peran.includes(p as any))) redirect("/");
  const { sanksi, murid, rombel, e } = await searchParams;
  const sb = await bkServer();
  const staf = ["kesiswaan", "admin", "guru_bk"].some((p) => peran.includes(p as any));

  let jenis: JenisSurat = "panggilan_ortu";
  let sanksiId: number | null = null;
  let m: any = null;

  if (sanksi) {
    const { data } = await sb.from("sanksi_murid").select("id,murid:murid_id(id,nama,nisn,rombel:rombel_id(nama)),tahap:tahap_id(poin_min,nama_tahap)").eq("id", Number(sanksi)).maybeSingle();
    if (data) {
      sanksiId = data.id; m = (data as any).murid;
      const pm = (data as any).tahap.poin_min;
      jenis = pm >= 150 ? "sp3" : pm >= 100 ? "sp2" : pm >= 75 ? "sp1" : "panggilan_ortu";
    }
  } else if (murid) {
    const { data } = await sb.from("murid").select("id,nama,nisn,rombel:rombel_id(nama)").eq("id", Number(murid)).maybeSingle();
    m = data;
  }

  // Pemilihan siswa untuk surat panggilan tanpa sanksi
  if (!m) {
    const { data: rb } = await sb.from("rombel").select("id,nama").eq("school_id", S).eq("aktif", true).order("tingkat").order("nama").limit(1000);
    const pilih = Number(rombel) || undefined;
    const { data: siswa } = pilih ? await sb.from("murid").select("id,nama").eq("rombel_id", pilih).eq("status", "aktif").order("nama").limit(200) : { data: [] as any[] };
    return (
      <>
        <h1>Surat pemanggilan orang tua</h1>
        <p>Pilih rombel lalu siswanya. Untuk surat peringatan (SP I-III), buka dari halaman <a href="/sanksi">Sanksi dan keberatan</a>.</p>
        <form method="get" className="baris"><select name="rombel" defaultValue={pilih ?? ""} style={{ ...f, width: "auto" }} aria-label="Rombel">
          <option value="" disabled>Pilih rombel…</option>{(rb ?? []).map((r: any) => <option key={r.id} value={r.id}>{r.nama}</option>)}</select>
          <button className="tombol pelan" type="submit">Tampilkan</button></form>
        <ul style={{ marginTop: "1rem" }}>{(siswa ?? []).map((s: any) => <li key={s.id}><a href={`/surat/baru?murid=${s.id}`}>{s.nama}</a></li>)}</ul>
      </>
    );
  }

  const [{ data: ps }, { data: guru }] = await Promise.all([
    sb.from("pengaturan_surat").select("tempat_default").eq("school_id", S).maybeSingle(),
    sb.from("guru").select("nama,nip").eq("user_id", sesi.user.id).maybeSingle(),
  ]);
  if (!staf && jenis !== "panggilan_ortu") redirect("/surat");
  const sp = jenis !== "panggilan_ortu";
  const jabatanSaya = peran.includes("guru_bk") ? "Guru BK" : peran.includes("wali_kelas") ? "Wali Kelas" : "Kesiswaan";
  const hariIni = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const besok = new Date(Date.now() + 3 * 86400000).toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

  return (
    <>
      <h1>Terbitkan {NAMA_JENIS[jenis]}</h1>
      <p>Untuk: <strong>{m.nama}</strong> ({m.rombel?.nama ?? "-"}). Isi surat disusun otomatis dari data poin dan pelanggaran, lalu bisa dicetak atau disimpan sebagai PDF. Nomor surat dan kode verifikasi dibuat otomatis.</p>
      {e && <div className="galat" role="alert">{e}</div>}
      <form action={buatSurat} style={{ maxWidth: 640 }}>
        <input type="hidden" name="jenis" value={jenis} /><input type="hidden" name="murid_id" value={m.id} />
        {sanksiId && <input type="hidden" name="sanksi_id" value={sanksiId} />}
        <div className="baris" style={{ marginBottom: "1rem" }}>
          <label className="kecil">Tanggal pertemuan <input type="date" name="tanggal" min={hariIni} defaultValue={besok} required /></label>
          <label className="kecil">Jam <input type="time" name="waktu" defaultValue="08:00" required /></label>
        </div>
        <div className="bidang"><label htmlFor="tempat">Tempat</label><input id="tempat" name="tempat" defaultValue={ps?.tempat_default} style={f} required /></div>
        <div className="bidang"><label htmlFor="menemui">Menemui</label>
          <input id="menemui" name="menemui" defaultValue={jenis === "sp3" ? "Kepala Sekolah, Guru BK, dan Kesiswaan" : sp ? "Guru BK dan Kesiswaan" : jabatanSaya} style={f} required /></div>
        {!sp && (
          <>
            <div className="bidang"><label htmlFor="alasan">Alasan pemanggilan</label>
              <select id="alasan" name="alasan" defaultValue="pembinaan" style={f}>{Object.entries(ALASAN).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
            <div className="bidang"><label htmlFor="ab">Bila memilih "Lainnya", tulis alasan (kalimat lanjutan dari "ananda …")</label>
              <input id="ab" name="alasan_bebas" style={f} placeholder="contoh: memerlukan pendampingan belajar di rumah" /></div>
          </>
        )}
        <div className="bidang"><label htmlFor="catatan">Catatan tambahan (opsional, ikut tercetak)</label><input id="catatan" name="catatan" style={f} /></div>

        <fieldset style={{ border: "1px solid var(--garis)", borderRadius: 6, padding: ".8rem 1rem", background: "var(--putih)", marginBottom: "1rem" }}>
          <legend>Penandatangan</legend>
          <label style={{ display: "block" }}><input type="radio" name="ttd" value="kepala" defaultChecked={sp} /> Kepala sekolah (sesuai Pengaturan surat)</label>
          <label style={{ display: "block" }}><input type="radio" name="ttd" value="lain" defaultChecked={!sp} /> Pejabat/guru lain:</label>
          <div className="baris" style={{ marginTop: ".4rem" }}>
            <input name="ttd_jabatan" defaultValue={jabatanSaya} style={{ ...f, width: "10rem" }} aria-label="Jabatan" />
            <input name="ttd_nama" defaultValue={guru?.nama ?? ""} style={{ ...f, width: "15rem" }} aria-label="Nama penandatangan" />
            <input name="ttd_nip" defaultValue={guru?.nip ?? ""} placeholder="NIP" style={{ ...f, width: "12rem" }} aria-label="NIP" />
          </div>
        </fieldset>
        <button className="tombol tombol-auto" type="submit">Terbitkan surat</button>
      </form>
    </>
  );
}
