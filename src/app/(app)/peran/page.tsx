import { halamanAdmin, NAMA_PERAN, type Peran } from "@/lib/peran";
import { bkAdmin } from "@/lib/supabase/admin";
import { tambahPeran, hapusPeran } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);
const MANUAL: Peran[] = ["guru_bk", "kesiswaan", "kepsek", "admin"];

export default async function Peran({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await halamanAdmin();
  const { ok, e } = await searchParams;
  const admin = bkAdmin();
  const [{ data: peran }, { data: guru }] = await Promise.all([
    admin.from("peran_pengguna").select("id,nama,peran,aktif").eq("school_id", S).eq("sumber", "manual").order("peran").order("nama"),
    admin.from("guru").select("id,nama,kode").eq("school_id", S).eq("aktif", true).not("user_id", "is", null).order("nama").limit(1000),
  ]);
  return (
    <>
      <h1>Pengaturan peran</h1>
      <p>Peran guru wali dan wali kelas terisi otomatis dari sinkron. Di sini hanya peran yang diberikan manual: guru BK, kesiswaan, kepala sekolah, dan admin. Peran guru BK membuka catatan konseling, jadi berikan seperlunya. Perubahan tercatat di audit log.</p>
      {ok && <div className="info">Perubahan tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      <h2 style={{ marginTop: "1.5rem" }}>Tambah peran</h2>
      {(guru ?? []).length === 0 ? <p>Belum ada guru dengan akun yang disetujui. Setujui akun guru dulu di menu Persetujuan akun guru.</p> : (
        <form action={tambahPeran} className="baris">
          <select name="guru" required defaultValue="" aria-label="Guru">
            <option value="" disabled>Pilih guru…</option>
            {(guru ?? []).map((g: any) => <option key={g.id} value={g.id}>{g.nama}{g.kode ? ` (${g.kode})` : ""}</option>)}
          </select>
          <select name="peran" required defaultValue="" aria-label="Peran">
            <option value="" disabled>Pilih peran…</option>
            {MANUAL.map((p) => <option key={p} value={p}>{NAMA_PERAN[p]}</option>)}
          </select>
          <button className="tombol tombol-auto" type="submit">Tambah</button>
        </form>
      )}

      <h2 style={{ marginTop: "2rem" }}>Peran manual saat ini</h2>
      <table className="tabel">
        <thead><tr><th>Nama</th><th>Peran</th><th></th></tr></thead>
        <tbody>
          {(peran ?? []).length === 0 && <tr><td colSpan={3}>Belum ada.</td></tr>}
          {(peran ?? []).map((r: any) => (
            <tr key={r.id}><td>{r.nama}</td><td>{NAMA_PERAN[r.peran as Peran]}</td>
              <td><form action={hapusPeran}><input type="hidden" name="id" value={r.id} /><button className="tombol pelan" type="submit">Cabut</button></form></td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
