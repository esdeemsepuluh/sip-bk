import { halamanAdmin } from "@/lib/peran";
import { bkAdmin } from "@/lib/supabase/admin";
import { Avatar } from "@/app/Avatar";
import { semua } from "@/lib/sync/master";
import { simpanUtama, tambahPengganti, hapusPengganti } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function PenugasanBk({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await halamanAdmin();
  const { ok, e } = await searchParams;
  const admin = bkAdmin();

  const { data: gw } = await admin.from("guru_wali_murid").select("tahun_ajaran").eq("school_id", S).limit(1);
  const tahun = gw?.[0]?.tahun_ajaran ?? process.env.TAHUN_AJARAN ?? "2026/2027";

  const { data: pBk } = await admin.from("peran_pengguna").select("user_id").eq("school_id", S).eq("peran", "guru_bk").eq("aktif", true);
  const uids = (pBk ?? []).map((x: any) => x.user_id);
  const { data: guruBk } = uids.length
    ? await admin.from("guru").select("id,nama,master_guru_id,foto_versi").eq("school_id", S).in("user_id", uids).order("nama")
    : { data: [] as any[] };

  const { data: rombel } = await admin.from("rombel").select("id,nama,tingkat").eq("school_id", S).eq("aktif", true).order("tingkat").order("nama").limit(1000);
  const murid = await semua(admin, "murid", "rombel_id", (q) => q.eq("school_id", S).eq("status", "aktif"));
  const jml = new Map<number, number>();
  murid.forEach((m: any) => m.rombel_id && jml.set(m.rombel_id, (jml.get(m.rombel_id) ?? 0) + 1));

  const { data: tugas } = await admin.from("penugasan_bk").select("id,guru_id,rombel_id,peran,berlaku_sampai")
    .eq("school_id", S).eq("tahun_ajaran", tahun).eq("aktif", true).limit(1000);
  const utama = new Map((tugas ?? []).filter((t: any) => t.peran === "utama").map((t: any) => [t.rombel_id, t.guru_id]));
  const pengganti = (tugas ?? []).filter((t: any) => t.peran === "pengganti");
  const namaRombel = new Map((rombel ?? []).map((r: any) => [r.id, r.nama]));
  const namaGuru = new Map((guruBk ?? []).map((g: any) => [g.id, g.nama]));

  // Beban kerja per guru BK dari penugasan yang sudah tersimpan
  const beban = new Map<number, { rombel: number; siswa: number }>();
  utama.forEach((g, r) => { const b = beban.get(g as number) ?? { rombel: 0, siswa: 0 }; b.rombel++; b.siswa += jml.get(r as number) ?? 0; beban.set(g as number, b); });
  const tanpa = (rombel ?? []).filter((r: any) => !utama.has(r.id));

  return (
    <>
      <h1>Penugasan guru BK</h1>
      <p>Tahun ajaran <strong>{tahun}</strong>. Tiap guru BK hanya melihat siswa, konsultasi, dan catatan di rombel yang ditugaskan kepadanya. Konsultasi siswa otomatis masuk ke guru BK rombelnya.</p>
      {ok && <div className="info">Perubahan tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      {(guruBk ?? []).length === 0 ? (
        <div className="galat">Belum ada guru BK. Tambahkan peran Guru BK di menu Pengaturan peran lebih dulu.</div>
      ) : (
        <>
          <h2 style={{ marginTop: "1.5rem" }}>Beban kerja</h2>
          <table className="tabel">
            <thead><tr><th>Guru BK</th><th>Rombel</th><th>Siswa aktif</th></tr></thead>
            <tbody>
              {(guruBk ?? []).map((g: any) => <tr key={g.id}><td><Avatar sebaris jenis="guru" id={g.master_guru_id} versi={g.foto_versi} nama={g.nama} ukuran={28} />{g.nama}</td><td>{beban.get(g.id)?.rombel ?? 0}</td><td>{beban.get(g.id)?.siswa ?? 0}</td></tr>)}
            </tbody>
          </table>
          {tanpa.length > 0 && <p style={{ color: "var(--merah)" }}>{tanpa.length} rombel belum punya guru BK.</p>}

          <h2 style={{ marginTop: "2rem" }}>Guru BK per rombel</h2>
          <form action={simpanUtama}>
            <input type="hidden" name="tahun" value={tahun} />
            <table className="tabel">
              <thead><tr><th>Rombel</th><th>Siswa</th><th>Guru BK</th></tr></thead>
              <tbody>
                {(rombel ?? []).map((r: any) => (
                  <tr key={r.id}><td>{r.nama}</td><td>{jml.get(r.id) ?? 0}</td>
                    <td>
                      <select name={`r_${r.id}`} defaultValue={(utama.get(r.id) as number | undefined) ?? ""} aria-label={`Guru BK untuk ${r.nama}`}>
                        <option value="">(belum ditugaskan)</option>
                        {(guruBk ?? []).map((g: any) => <option key={g.id} value={g.id}>{g.nama}</option>)}
                      </select>
                    </td></tr>
                ))}
              </tbody>
            </table>
            <button className="tombol tombol-auto" style={{ marginTop: "1rem" }} type="submit">Simpan penugasan</button>
          </form>

          <h2 style={{ marginTop: "2rem" }}>Guru BK pengganti sementara</h2>
          <form action={tambahPengganti} className="baris">
            <input type="hidden" name="tahun" value={tahun} />
            <select name="guru" required defaultValue="" aria-label="Guru BK pengganti">
              <option value="" disabled>Guru BK pengganti…</option>
              {(guruBk ?? []).map((g: any) => <option key={g.id} value={g.id}>{g.nama}</option>)}
            </select>
            <select name="rombel" required defaultValue="" aria-label="Rombel">
              <option value="" disabled>Rombel…</option>
              {(rombel ?? []).map((r: any) => <option key={r.id} value={r.id}>{r.nama}</option>)}
            </select>
            <label className="kecil">sampai <input type="date" name="sampai" required /></label>
            <button className="tombol tombol-auto" type="submit">Tambah</button>
          </form>
          <table className="tabel" style={{ marginTop: "1rem" }}>
            <thead><tr><th>Pengganti</th><th>Rombel</th><th>Berlaku sampai</th><th></th></tr></thead>
            <tbody>
              {pengganti.length === 0 && <tr><td colSpan={4}>Tidak ada.</td></tr>}
              {pengganti.map((t: any) => (
                <tr key={t.id}><td>{namaGuru.get(t.guru_id)}</td><td>{namaRombel.get(t.rombel_id)}</td><td>{t.berlaku_sampai}</td>
                  <td><form action={hapusPengganti}><input type="hidden" name="id" value={t.id} /><button className="tombol pelan" type="submit">Hapus</button></form></td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
