import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkAdmin } from "@/lib/supabase/admin";
import { buatPratinjau, terapkan } from "./actions";

export const maxDuration = 60;
const S = Number(process.env.SCHOOL_ID ?? 1);
const LABEL: Record<string, string> = {
  siswaTanpaNisn: "Siswa aktif tanpa NISN (tidak bisa dibuatkan akun)",
  siswaTanpaRombel: "Siswa aktif tanpa rombel",
  siswaTanpaGuruWali: "Siswa aktif tanpa guru wali",
  guruAktifTanpaNip: "Guru aktif tanpa NIP",
  rombelTanpaWali: "Rombel tanpa wali kelas",
  penugasanDiabaikan: "Penugasan guru wali untuk siswa non-aktif (diabaikan)",
};

export default async function Sinkron({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi?.peran.includes("admin")) redirect("/");
  const { ok } = await searchParams;
  const admin = bkAdmin();
  const { data: log } = await admin.from("sync_log").select("id,status,ringkasan,dibuat_pada")
    .eq("school_id", S).order("id", { ascending: false }).limit(1).maybeSingle();
  const pratinjau = log?.status === "pratinjau" ? log : null;

  let hitung: Record<string, number> = {};
  let hilang: any[] = [];
  if (pratinjau) {
    // Hitung langsung di database (API membatasi 1000 baris per permintaan)
    const kombinasi = ["murid", "guru", "rombel"].flatMap((t) => ["baru", "berubah", "hilang"].map((j) => [t, j] as const));
    const hasil = await Promise.all(kombinasi.map(([t, j]) =>
      admin.from("sync_selisih").select("id", { count: "exact", head: true }).eq("sync_id", pratinjau.id).eq("tabel", t).eq("jenis", j)));
    kombinasi.forEach(([t, j], i) => { hitung[`${t}:${j}`] = hasil[i].count ?? 0; });
    const { data } = await admin.from("sync_selisih").select("id,tabel,jenis,data").eq("sync_id", pratinjau.id).eq("jenis", "hilang").limit(1000);
    hilang = data ?? [];
  }
  const p = (pratinjau?.ringkasan as any)?.peringatan ?? {};

  return (
    <>
      <h1>Sinkron data induk</h1>
      <p>Mengambil siswa aktif, guru aktif, rombel, guru wali, wali kelas, dan kop surat dari Data Induk. Hanya kolom yang dibutuhkan BK yang dibawa. Tidak ada yang berubah sebelum Anda menekan Terapkan.</p>
      {ok && <div className="info">Sinkron berhasil diterapkan.</div>}
      {ok && (log?.ringkasan as any)?.kop && <div className="info">{(log!.ringkasan as any).kop}</div>}

      <form action={buatPratinjau}><button className="tombol tombol-auto" type="submit">Buat pratinjau sinkron</button></form>

      {pratinjau && (
        <section style={{ marginTop: "2rem" }}>
          <h2>Pratinjau</h2>
          <table className="tabel">
            <thead><tr><th>Data</th><th>Baru</th><th>Berubah</th><th>Hilang / non-aktif</th></tr></thead>
            <tbody>
              {["murid", "guru", "rombel"].map((t) => (
                <tr key={t}><td>{t}</td><td>{hitung[`${t}:baru`] ?? 0}</td><td>{hitung[`${t}:berubah`] ?? 0}</td><td>{hitung[`${t}:hilang`] ?? 0}</td></tr>
              ))}
            </tbody>
          </table>

          <h3 style={{ marginTop: "1.5rem" }}>Perlu diperhatikan</h3>
          <ul>
            <li>Siswa aktif yang akan disinkronkan: <strong>{p.siswaAktif ?? 0}</strong></li>
            {Object.keys(LABEL).map((k) => (p[k] ? <li key={k}>{LABEL[k]}: <strong>{p[k]}</strong></li> : null))}
          </ul>

          <form action={terapkan}>
            <input type="hidden" name="log_id" value={pratinjau.id} />
            {hilang.length > 0 && (
              <>
                <h3 style={{ marginTop: "1.5rem" }}>Data yang tidak lagi aktif di Data Induk</h3>
                <p>Pilih tindakan. Disarankan <em>nonaktifkan</em> agar riwayat layanan tetap tersimpan. <em>Hapus</em> hanya berhasil bila tidak punya riwayat.</p>
                <table className="tabel">
                  <thead><tr><th>Data</th><th>Nama</th><th>Keterangan</th><th>Tindakan</th></tr></thead>
                  <tbody>
                    {hilang.map((h) => (
                      <tr key={h.id}>
                        <td>{h.tabel}</td><td>{h.data?.nama}</td><td>{h.data?.detail}</td>
                        <td>
                          <select name={`k_${h.id}`} defaultValue="nonaktifkan" aria-label={`Tindakan untuk ${h.data?.nama}`}>
                            <option value="nonaktifkan">Nonaktifkan</option>
                            <option value="hapus">Hapus</option>
                            <option value="abaikan">Abaikan</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
            <button className="tombol tombol-auto" style={{ marginTop: "1.5rem" }} type="submit">Terapkan sinkron</button>
          </form>
        </section>
      )}
    </>
  );
}
