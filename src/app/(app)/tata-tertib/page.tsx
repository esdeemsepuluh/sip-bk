import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { simpanTataTertib, tambahJenis, simpanTahunAjaran } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);
const input = { padding: ".35rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" } as const;

export default async function TataTertib({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  const ubah = sesi!.peran.includes("kesiswaan") || sesi!.peran.includes("admin");
  const { ok, e } = await searchParams;
  const sb = await bkServer();
  const [{ data: jenis }, { data: tahap }, { data: ps }] = await Promise.all([
    sb.from("tata_tertib").select("id,kode,kategori,uraian,poin,aktif,boleh_wali_kelas,seumur_hidup,langsung_berat").eq("school_id", S).order("kategori").order("urutan").limit(1000),
    sb.from("tahap_sanksi").select("poin_min,poin_maks,nama_tahap,tindakan").eq("school_id", S).order("poin_min"),
    sb.from("pengaturan_sekolah").select("tahun_ajaran_aktif").eq("school_id", S).maybeSingle(),
  ]);
  const kategori = [...new Set((jenis ?? []).map((j: any) => j.kategori))];

  const Tabel = ({ k }: { k: string }) => (
    <>
      <h3 style={{ marginTop: "1.5rem" }}>{k}</h3>
      <table className="tabel">
        <thead><tr><th>Kode</th><th>Pelanggaran</th><th>Poin</th>{ubah && <><th>Wali kelas boleh mencatat</th><th>Aktif</th></>}<th>Catatan</th></tr></thead>
        <tbody>
          {(jenis ?? []).filter((j: any) => j.kategori === k).map((j: any) => (
            <tr key={j.id} style={j.aktif ? undefined : { opacity: 0.55 }}>
              <td>{j.kode}</td><td>{j.uraian}</td>
              <td>{ubah ? <input type="number" name={`p_${j.id}`} defaultValue={j.poin} min={0} max={150} style={{ ...input, width: "5rem" }} aria-label={`Poin ${j.kode}`} /> : j.poin}</td>
              {ubah && <>
                <td><input type="checkbox" name={`w_${j.id}`} defaultChecked={j.boleh_wali_kelas} aria-label={`Wali kelas boleh ${j.kode}`} /></td>
                <td><input type="checkbox" name={`a_${j.id}`} defaultChecked={j.aktif} aria-label={`Aktif ${j.kode}`} /></td></>}
              <td><small>{j.langsung_berat ? "Langsung tahap terakhir. " : ""}{j.seumur_hidup ? "Tidak diputihkan." : ""}</small></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );

  return (
    <>
      <h1>Daftar tata tertib</h1>
      <p>Sumber: Pedoman Peraturan Tata Tertib Murid SMK Negeri 10 Semarang. Tahun ajaran aktif: <strong>{ps?.tahun_ajaran_aktif}</strong>. Poin diputihkan tiap tahun ajaran, kecuali pelanggaran bertanda "tidak diputihkan".</p>
      {ok && <div className="info">Perubahan tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      <h2 style={{ marginTop: "1.5rem" }}>Tahap sanksi</h2>
      <table className="tabel">
        <thead><tr><th>Poin</th><th>Tahap</th><th>Tindakan</th></tr></thead>
        <tbody>{(tahap ?? []).map((t: any) => <tr key={t.poin_min}><td>{t.poin_min}{t.poin_maks ? `-${t.poin_maks}` : "+"}</td><td>{t.nama_tahap}</td><td>{t.tindakan}</td></tr>)}</tbody>
      </table>

      <h2 style={{ marginTop: "2rem" }}>Jenis pelanggaran dan poin</h2>
      {ubah ? (
        <form action={simpanTataTertib}>
          <input type="hidden" name="ids" value={(jenis ?? []).map((j: any) => j.id).join(",")} />
          <p>Mengubah poin <strong>hanya berlaku untuk pencatatan berikutnya</strong>; pelanggaran yang sudah tercatat tidak berubah. Jenis yang dinonaktifkan tidak muncul lagi di formulir pencatatan.</p>
          {kategori.map((k) => <Tabel key={k} k={k} />)}
          <button className="tombol tombol-auto" style={{ marginTop: "1rem" }} type="submit">Simpan perubahan</button>
        </form>
      ) : kategori.map((k) => <Tabel key={k} k={k} />)}

      {ubah && (
        <>
          <h2 style={{ marginTop: "2.5rem" }}>Tambah jenis pelanggaran</h2>
          <form action={tambahJenis} className="baris">
            <input name="kode" placeholder="Kode (A34)" required style={{ ...input, width: "7rem" }} aria-label="Kode" />
            <select name="kategori" required defaultValue="" style={input} aria-label="Kategori">
              <option value="" disabled>Kategori…</option>
              {["Sikap Perilaku", "Kerajinan", "Kerapian"].map((k) => <option key={k}>{k}</option>)}
            </select>
            <input name="uraian" placeholder="Uraian pelanggaran" required style={{ ...input, flex: 1, minWidth: 240 }} aria-label="Uraian" />
            <input name="poin" type="number" min={1} max={149} placeholder="Poin" required style={{ ...input, width: "5.5rem" }} aria-label="Poin" />
            <label className="kecil"><input type="checkbox" name="wk" /> wali kelas boleh</label>
            <button className="tombol tombol-auto" type="submit">Tambah</button>
          </form>

          <h2 style={{ marginTop: "2.5rem" }}>Tahun ajaran aktif</h2>
          <p>Mengganti tahun ajaran berarti <strong>pemutihan</strong>: poin tahun sebelumnya tidak lagi dihitung (kecuali yang tidak diputihkan). Lakukan sekali, saat tahun ajaran baru dimulai.</p>
          <form action={simpanTahunAjaran} className="baris">
            <input name="ta" defaultValue={ps?.tahun_ajaran_aktif} required pattern="\d{4}/\d{4}" style={{ ...input, width: "9rem" }} aria-label="Tahun ajaran" />
            <label className="kecil"><input type="checkbox" name="paham" /> Saya mengerti poin tahun sebelumnya tidak lagi dihitung</label>
            <button className="tombol tombol-auto" type="submit">Ganti tahun ajaran</button>
          </form>
        </>
      )}
    </>
  );
}
