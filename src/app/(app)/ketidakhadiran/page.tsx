import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi, modeAktif } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { DAFTAR_RENTANG } from "@/lib/rentang-hadir";
import { ambilRekap, daftarPeriode, periodeKini, tahunArsip } from "@/lib/arsip-hadir";
import { jumlah, type SiswaBk, type Hari } from "@/lib/rekap-ajun";

export const maxDuration = 60;
const S = Number(process.env.SCHOOL_ID ?? 1);
const KOLOM = "id,nama,nisn,master_murid_id,rombel:rombel_id(nama)";
const LABEL = { hadir: "Hadir", sakit: "Sakit", izin: "Izin", alpa: "Tanpa keterangan" };
const tgl = (d: string) => new Date(d + "T00:00:00+07:00").toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const rapikan = (x: any): SiswaBk => ({ ...x, rombel: x.rombel?.nama });

export default async function Ketidakhadiran({ searchParams }: { searchParams: Promise<{ rentang?: string; rombel?: string; murid?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/");
  const q = await searchParams;
  const { mode } = await modeAktif(sesi.peran);
  const sb = await bkServer();
  const rentang = q.rentang === "tahun" || /^\d{4}-\d{4}$/.test(q.rentang ?? "") ? q.rentang! : "semester";
  // ---- tentukan siswa yang boleh dilihat ----
  let siswa: SiswaBk[] = [], pilihan: { id: string; nama: string }[] = [], pilih = "";
  if (mode === "siswa") {
    const { data } = await sb.from("murid").select(KOLOM).eq("school_id", S).limit(1);
    siswa = (data ?? []).map(rapikan);
  } else {
    const luas = mode === "kesiswaan" || mode === "kepsek" || mode === "admin";
    if (luas) {
      const { data } = await sb.from("rombel").select("id,nama").eq("school_id", S).eq("aktif", true).order("tingkat").order("nama").limit(1000);
      pilihan = (data ?? []).map((r: any) => ({ id: String(r.id), nama: r.nama }));
    } else {
      const { data: g } = await sb.from("guru").select("id").eq("user_id", sesi.user.id).maybeSingle();
      const ids = new Set<number>();
      if (g && sesi.peran.includes("wali_kelas") && mode === "guru") { const { data } = await sb.from("rombel").select("id").eq("wali_kelas_guru_id", g.id); (data ?? []).forEach((r: any) => ids.add(r.id)); }
      if (g && mode === "guru_bk") { const { data } = await sb.from("penugasan_bk").select("rombel_id").eq("guru_id", g.id).eq("aktif", true); (data ?? []).forEach((r: any) => ids.add(r.rombel_id)); }
      if (ids.size) { const { data } = await sb.from("rombel").select("id,nama").in("id", [...ids]).order("nama"); pilihan = (data ?? []).map((r: any) => ({ id: String(r.id), nama: r.nama })); }
      if (mode === "guru" && sesi.peran.includes("guru_wali")) pilihan.push({ id: "asuh", nama: "Siswa asuh saya" });
    }
    pilih = pilihan.find((p) => p.id === q.rombel)?.id ?? pilihan[0]?.id ?? "";   // hanya pilihan yang berwenang
    if (pilih === "asuh") {
      const { data } = await sb.from("guru_wali_murid").select(`murid:murid_id(${KOLOM})`).limit(200);
      siswa = (data ?? []).map((x: any) => x.murid).filter(Boolean).map(rapikan).sort((a, b) => a.nama.localeCompare(b.nama));
    } else if (pilih) {
      const { data } = await sb.from("murid").select(KOLOM).eq("rombel_id", Number(pilih)).eq("status", "aktif").order("nama").limit(200);
      siswa = (data ?? []).map(rapikan);
    }
  }

  const detail = mode === "siswa" ? siswa[0] : siswa.find((s) => String(s.id) === q.murid);
  const periodeDipilih = daftarPeriode(rentang);
  const { data, galat } = await ambilRekap(detail ? [detail] : siswa, periodeDipilih);
  const lampau = await tahunArsip(siswa.map((s) => s.id));
  const kini = periodeKini();
  const url = (o: Record<string, string>) => "/ketidakhadiran?" + new URLSearchParams({ rentang, ...(pilih ? { rombel: pilih } : {}), ...o });

  const rincian = (h: Hari[]) => {
    const n = jumlah(h), absen = h.filter((x) => x.status !== "hadir" || x.terlambat || x.jamAlpa.length);
    return (<>
      <p>Hari tercatat <strong>{n.total}</strong> {mode !== "siswa" && <>· Hadir <strong>{n.hadir}</strong> </>}· Sakit <strong>{n.sakit}</strong> · Izin <strong>{n.izin}</strong> · Tanpa keterangan <strong>{n.alpa}</strong> · Terlambat <strong>{n.telat}</strong></p>
      <div style={{ overflowX: "auto" }}><table className="tabel">
        <thead><tr><th>Tanggal</th><th>Keterangan</th><th>Jam tidak hadir</th></tr></thead>
        <tbody>
          {absen.length === 0 && <tr><td colSpan={3}>{n.total ? "Tidak ada ketidakhadiran pada rentang ini." : "Belum ada presensi pada rentang ini."}</td></tr>}
          {absen.map((x) => <tr key={x.tanggal}><td>{tgl(x.tanggal)}</td><td>{x.status === "hadir" ? (x.terlambat ? "Terlambat" : "Hadir, tidak ikut sebagian jam") : LABEL[x.status]}</td><td>{x.jamAlpa.length ? `Jam ke-${x.jamAlpa.join(", ")}` : "-"}</td></tr>)}
        </tbody>
      </table></div>
    </>);
  };

  const baris = detail ? [] : siswa.map((s) => ({ s, cocok: data.get(s.id)!.cocok, ...jumlah(data.get(s.id)!.hari) }))
    .sort((a, b) => b.alpa - a.alpa || (b.sakit + b.izin) - (a.sakit + a.izin) || a.s.nama.localeCompare(b.s.nama));

  return (
    <>
      <h1>{mode === "siswa" ? "Ketidakhadiran saya" : "Rekap ketidakhadiran siswa"}</h1>
      <p><small>{rentang === "semester" ? `Semester ${kini.smt === "GASAL" ? "Gasal" : "Genap"} ${kini.ta}` : `Akumulasi tahun ajaran ${rentang === "tahun" ? kini.ta : rentang}`}. Semester yang sudah dikunci tidak berubah lagi.</small></p>
      {galat && <div className="galat" role="alert">{galat}</div>}
      <form method="get" className="baris" style={{ marginBottom: "1rem" }}>
        <label className="kecil">Rentang
          <select name="rentang" defaultValue={rentang}>{DAFTAR_RENTANG.map((r) => <option key={r.nilai} value={r.nilai}>{r.label}</option>)}{lampau.map((t) => <option key={t} value={t}>Tahun ajaran {t}</option>)}</select></label>
        {pilihan.length > 0 && <label className="kecil">Rombel
          <select name="rombel" defaultValue={pilih}>{pilihan.map((r) => <option key={r.id} value={r.id}>{r.nama}</option>)}</select></label>}
        <button className="tombol pelan" type="submit">Tampilkan</button>
      </form>
      {mode !== "siswa" && pilihan.length === 0 && <div className="galat">Belum ada rombel atau siswa yang menjadi kewenangan Anda.</div>}
      {detail ? (<>
        {mode !== "siswa" && <><p><Link href={url({})}>← Kembali ke daftar</Link></p><h2>{detail.nama}</h2></>}
        {!data.get(detail.id)!.cocok && !galat && <div className="info">Data siswa ini belum ditemukan di AJuN. Minta admin memeriksa kesamaan NISN atau nama.</div>}
        {!galat && rincian(data.get(detail.id)!.hari)}
      </>) : mode !== "siswa" && !galat && (
        <div style={{ overflowX: "auto" }}><table className="tabel">
          <thead><tr><th>Siswa</th><th>Sakit</th><th>Izin</th><th>Tanpa ket.</th><th>Terlambat</th><th>Hari tercatat</th></tr></thead>
          <tbody>
            {baris.map((b) => <tr key={b.s.id}>
              <td><Link href={url({ murid: String(b.s.id) })}>{b.s.nama}</Link>{!b.cocok && !galat && <small> (belum cocok di AJuN)</small>}</td>
              <td>{b.sakit}</td><td>{b.izin}</td><td><strong style={{ color: b.alpa ? "var(--merah)" : undefined }}>{b.alpa}</strong></td><td>{b.telat}</td><td>{b.total}</td>
            </tr>)}
          </tbody>
        </table></div>
      )}
    </>
  );
}
