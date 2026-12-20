import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";

const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function RekapPoin({ searchParams }: { searchParams: Promise<{ rombel?: string }> }) {
  const sesi = await ambilSesi();
  const peran = sesi?.peran ?? [];
  const luas = peran.includes("kesiswaan") || peran.includes("admin");
  const perRombel = luas || peran.includes("guru_bk") || peran.includes("wali_kelas");
  if (!sesi || !(perRombel || peran.includes("guru_wali"))) redirect("/");
  const { rombel } = await searchParams;
  const sb = await bkServer();

  let daftarRombel: { id: number; nama: string }[] = [];
  let siswa: any[] = [];
  let judul = "Rekap poin siswa asuh";

  if (perRombel) {
    judul = "Rekap poin per rombel";
    if (luas) {
      const { data } = await sb.from("rombel").select("id,nama").eq("school_id", S).eq("aktif", true).order("tingkat").order("nama").limit(1000);
      daftarRombel = data ?? [];
    } else {
      const { data: g } = await sb.from("guru").select("id").eq("user_id", sesi.user.id).maybeSingle();
      const ids = new Set<number>();
      if (g && peran.includes("wali_kelas")) { const { data } = await sb.from("rombel").select("id").eq("wali_kelas_guru_id", g.id); (data ?? []).forEach((r: any) => ids.add(r.id)); }
      if (g && peran.includes("guru_bk")) { const { data } = await sb.from("penugasan_bk").select("rombel_id").eq("guru_id", g.id).eq("aktif", true); (data ?? []).forEach((r: any) => ids.add(r.rombel_id)); }
      if (ids.size) { const { data } = await sb.from("rombel").select("id,nama").in("id", [...ids]).order("nama"); daftarRombel = data ?? []; }
    }
    const pilih = Number(rombel) || daftarRombel[0]?.id;
    if (pilih) { const { data } = await sb.from("murid").select("id,nama,master_murid_id,foto_versi").eq("rombel_id", pilih).eq("status", "aktif").order("nama").limit(200); siswa = data ?? []; }
  } else {
    const { data } = await sb.from("guru_wali_murid").select("murid:murid_id(id,nama,master_murid_id,foto_versi,rombel:rombel_id(nama))").limit(200);
    siswa = (data ?? []).map((x: any) => ({ ...x.murid, rombel: x.murid?.rombel?.nama })).filter((x: any) => x.id).sort((a: any, b: any) => a.nama.localeCompare(b.nama));
  }

  const ids = siswa.map((s) => s.id);
  const { data: ps } = await sb.from("pengaturan_sekolah").select("tahun_ajaran_aktif").eq("school_id", S).maybeSingle();
  const [{ data: poin }, { data: sanksi }] = ids.length ? await Promise.all([
    sb.from("v_poin_murid").select("murid_id,total_poin").in("murid_id", ids),
    sb.from("sanksi_murid").select("murid_id,status,tahap:tahap_id(poin_min,nama_tahap)").in("murid_id", ids).eq("tahun_ajaran", ps?.tahun_ajaran_aktif ?? "").neq("status", "dibatalkan"),
  ]) : [{ data: [] as any[] }, { data: [] as any[] }];
  const total = new Map((poin ?? []).map((p: any) => [p.murid_id, Number(p.total_poin ?? 0)]));
  const tertinggi = new Map<number, any>();
  (sanksi ?? []).forEach((s: any) => { const c = tertinggi.get(s.murid_id); if (!c || s.tahap.poin_min > c.tahap.poin_min) tertinggi.set(s.murid_id, s); });
  const baris = siswa.map((s) => ({ ...s, poin: total.get(s.id) ?? 0, sanksi: tertinggi.get(s.id) })).sort((a, b) => b.poin - a.poin || a.nama.localeCompare(b.nama));
  const pilihId = Number(rombel) || daftarRombel[0]?.id;

  return (
    <>
      <h1>{judul}</h1>
      <p>Tahun ajaran {ps?.tahun_ajaran_aktif}. Diurutkan dari poin tertinggi. Hanya poin dan tahap sanksi yang ditampilkan, bukan isi konseling.</p>
      {perRombel && (daftarRombel.length === 0 ? <div className="galat">Belum ada rombel yang menjadi kewenangan Anda.</div> : (
        <form method="get" className="baris" style={{ marginBottom: "1rem" }}>
          <label className="kecil">Rombel
            <select name="rombel" defaultValue={pilihId}>{daftarRombel.map((r) => <option key={r.id} value={r.id}>{r.nama}</option>)}</select></label>
          <button className="tombol pelan" type="submit">Tampilkan</button>
        </form>))}
      <table className="tabel">
        <thead><tr><th>Siswa</th>{!perRombel && <th>Rombel</th>}<th>Total poin</th><th>Tahap sanksi</th></tr></thead>
        <tbody>
          {baris.length === 0 && <tr><td colSpan={4}>Tidak ada data.</td></tr>}
          {baris.map((b) => (
            <tr key={b.id}>
              <td><div style={{ display: "flex", alignItems: "center", gap: ".6rem" }}><Avatar jenis="murid" id={b.master_murid_id} versi={b.foto_versi} nama={b.nama} ukuran={32} /><span>{b.nama}</span></div></td>{!perRombel && <td>{b.rombel}</td>}
              <td><strong style={{ color: b.poin >= 75 ? "var(--merah)" : b.poin >= 50 ? "var(--kuning)" : undefined }}>{b.poin}</strong></td>
              <td>{b.sanksi ? `${b.sanksi.tahap.nama_tahap} (${b.sanksi.status})` : "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
