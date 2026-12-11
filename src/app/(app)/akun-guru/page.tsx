import { halamanAdmin } from "@/lib/peran";
import { bkAdmin } from "@/lib/supabase/admin";
import { setujui, tolak, cabut } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function AkunGuru({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await halamanAdmin();
  const { ok, e } = await searchParams;
  const admin = bkAdmin();
  const [{ data: akun }, { data: guru }] = await Promise.all([
    admin.from("akun_master").select("id,email,status,guru_id,login_terakhir").eq("school_id", S).order("id"),
    admin.from("guru").select("id,nama,kode,user_id,aktif").eq("school_id", S).eq("aktif", true).order("nama").limit(1000),
  ]);
  const nama = new Map((guru ?? []).map((g: any) => [g.id, g.nama]));
  const bebas = (guru ?? []).filter((g: any) => !g.user_id);
  const belum = (akun ?? []).filter((a: any) => a.status !== "disetujui");
  const sudah = (akun ?? []).filter((a: any) => a.status === "disetujui");

  return (
    <>
      <h1>Persetujuan akun guru</h1>
      <p>Guru yang login lewat Data Induk muncul di sini. Cocokkan emailnya dengan data guru yang benar sebelum menyetujui, karena persetujuan membuka data siswa sesuai perannya.</p>
      {ok && <div className="info">Perubahan tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}
      {bebas.length === 0 && <div className="galat">Belum ada data guru yang bisa dipilih. Jalankan Sinkron data induk lebih dulu.</div>}

      <h2 style={{ marginTop: "1.5rem" }}>Menunggu / ditolak ({belum.length})</h2>
      <table className="tabel">
        <thead><tr><th>Email</th><th>Status</th><th>Cocokkan dengan guru</th><th>Tindakan</th></tr></thead>
        <tbody>
          {belum.length === 0 && <tr><td colSpan={4}>Tidak ada.</td></tr>}
          {belum.map((a: any) => (
            <tr key={a.id}>
              <td>{a.email}</td><td>{a.status}</td>
              <td>
                <form action={setujui} className="baris">
                  <input type="hidden" name="akun" value={a.id} />
                  <select name="guru" required defaultValue="" aria-label={`Guru untuk ${a.email}`}>
                    <option value="" disabled>Pilih guru…</option>
                    {bebas.map((g: any) => <option key={g.id} value={g.id}>{g.nama}{g.kode ? ` (${g.kode})` : ""}</option>)}
                  </select>
                  <button className="tombol tombol-auto" type="submit">Setujui</button>
                </form>
              </td>
              <td>{a.status === "menunggu" && (
                <form action={tolak}><input type="hidden" name="akun" value={a.id} /><button className="tombol pelan" type="submit">Tolak</button></form>)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ marginTop: "2rem" }}>Sudah disetujui ({sudah.length})</h2>
      <table className="tabel">
        <thead><tr><th>Email</th><th>Guru</th><th>Login terakhir</th><th></th></tr></thead>
        <tbody>
          {sudah.length === 0 && <tr><td colSpan={4}>Belum ada.</td></tr>}
          {sudah.map((a: any) => (
            <tr key={a.id}>
              <td>{a.email}</td><td>{nama.get(a.guru_id) ?? "-"}</td>
              <td>{a.login_terakhir ? new Date(a.login_terakhir).toLocaleString("id-ID") : "-"}</td>
              <td><form action={cabut}><input type="hidden" name="akun" value={a.id} /><button className="tombol pelan" type="submit">Cabut akses</button></form></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
