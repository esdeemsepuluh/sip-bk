import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";
import { catatPelanggaran } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function Pelanggaran({ searchParams }: { searchParams: Promise<{ rombel?: string; ok?: string; e?: string; n?: string }> }) {
  const sesi = await ambilSesi();
  const peran = sesi?.peran ?? [];
  const semuaRombel = peran.includes("kesiswaan") || peran.includes("admin");
  const bisa = semuaRombel || peran.includes("guru_bk") || peran.includes("wali_kelas");
  if (!sesi || !bisa) redirect("/");
  const { rombel, ok, e, n } = await searchParams;
  const sb = await bkServer();
  const hanyaWali = !semuaRombel && !peran.includes("guru_bk");

  // Rombel yang boleh dipilih
  let daftarRombel: { id: number; nama: string }[] = [];
  if (semuaRombel) {
    const { data } = await sb.from("rombel").select("id,nama").eq("school_id", S).eq("aktif", true).order("tingkat").order("nama").limit(1000);
    daftarRombel = data ?? [];
  } else {
    const { data: g } = await sb.from("guru").select("id").eq("user_id", sesi.user.id).maybeSingle();
    const ids = new Set<number>();
    if (g) {
      if (peran.includes("wali_kelas")) {
        const { data } = await sb.from("rombel").select("id").eq("wali_kelas_guru_id", g.id);
        (data ?? []).forEach((r: any) => ids.add(r.id));
      }
      if (peran.includes("guru_bk")) {
        const { data } = await sb.from("penugasan_bk").select("rombel_id").eq("guru_id", g.id).eq("aktif", true);
        (data ?? []).forEach((r: any) => ids.add(r.rombel_id));
      }
    }
    if (ids.size) {
      const { data } = await sb.from("rombel").select("id,nama").in("id", [...ids]).order("nama");
      daftarRombel = data ?? [];
    }
  }
  const rombelId = Number(rombel) || daftarRombel[0]?.id;

  const [{ data: siswa }, { data: jenis }, { data: terbaru }] = await Promise.all([
    rombelId ? sb.from("murid").select("id,nama,nisn,master_murid_id,foto_versi").eq("rombel_id", rombelId).eq("status", "aktif").order("nama").limit(200) : Promise.resolve({ data: [] as any[] }),
    (() => { let q = sb.from("tata_tertib").select("id,kode,kategori,uraian,poin").eq("school_id", S).eq("aktif", true).order("kategori").order("urutan");
             return hanyaWali ? q.eq("boleh_wali_kelas", true) : q; })(),
    sb.from("pelanggaran_murid").select("id,tanggal,poin,status,murid:murid_id(nama,master_murid_id,foto_versi),tt:tata_tertib_id(kode,uraian)").order("id", { ascending: false }).limit(30),
  ]);
  const perKategori = new Map<string, any[]>();
  (jenis ?? []).forEach((j: any) => perKategori.set(j.kategori, [...(perKategori.get(j.kategori) ?? []), j]));
  const hariIni = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

  return (
    <>
      <h1>{hanyaWali ? "Catat pelanggaran" : "Pelanggaran siswa"}</h1>
      <p>Pilih rombel, centang siswa yang melakukan pelanggaran yang sama, lalu pilih jenisnya. Poin diambil otomatis dari tata tertib dan tahap sanksi tercatat sendiri oleh sistem. {hanyaWali && "Wali kelas dapat mencatat jenis pelanggaran ringan saja; yang berat diteruskan ke guru BK atau kesiswaan."}</p>
      {ok && <div className="info">{ok} pelanggaran tercatat.{n && <> <strong>Perlu tindak lanjut:</strong> {n}.</>}</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      {daftarRombel.length === 0 ? <div className="galat">Belum ada rombel yang menjadi kewenangan Anda.</div> : (
        <>
          <form method="get" className="baris" style={{ marginBottom: "1rem" }}>
            <label className="kecil">Rombel
              <select name="rombel" defaultValue={rombelId}>
                {daftarRombel.map((r) => <option key={r.id} value={r.id}>{r.nama}</option>)}
              </select></label>
            <button className="tombol pelan" type="submit">Tampilkan siswa</button>
          </form>

          <form action={catatPelanggaran}>
            <input type="hidden" name="rombel" value={rombelId} />
            <fieldset style={{ border: "1px solid var(--garis)", borderRadius: 6, background: "var(--putih)", padding: ".8rem 1rem" }}>
              <legend>Siswa ({(siswa ?? []).length})</legend>
              <div style={{ columns: "220px", fontSize: ".92rem" }}>
                {(siswa ?? []).map((s: any) => (
                  <label key={s.id} style={{ display: "flex", alignItems: "center", gap: ".5rem", marginBottom: ".3rem" }}><input type="checkbox" name="murid" value={s.id} /><Avatar jenis="murid" id={s.master_murid_id} versi={s.foto_versi} nama={s.nama} ukuran={32} /><span>{s.nama}</span></label>
                ))}
              </div>
            </fieldset>
            <div className="bidang" style={{ marginTop: "1rem" }}>
              <label htmlFor="tt">Jenis pelanggaran</label>
              <select id="tt" name="tt" required defaultValue="" style={{ width: "100%", padding: ".6rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }}>
                <option value="" disabled>Pilih jenis…</option>
                {[...perKategori].map(([k, items]) => (
                  <optgroup key={k} label={k}>
                    {items.map((j: any) => <option key={j.id} value={j.id}>{j.kode} · {j.uraian} ({j.poin} poin)</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="baris">
              <label className="kecil">Tanggal <input type="date" name="tanggal" defaultValue={hariIni} max={hariIni} required /></label>
              <input name="catatan" placeholder="Catatan singkat (opsional)" aria-label="Catatan" style={{ flex: 1, minWidth: 220, padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
              <button className="tombol tombol-auto" type="submit">Catat pelanggaran</button>
            </div>
          </form>
        </>
      )}

      <h2 style={{ marginTop: "2rem" }}>30 pencatatan terakhir</h2>
      <table className="tabel">
        <thead><tr><th>Tanggal</th><th>Siswa</th><th>Pelanggaran</th><th>Poin</th><th>Status</th></tr></thead>
        <tbody>
          {(terbaru ?? []).length === 0 && <tr><td colSpan={5}>Belum ada.</td></tr>}
          {(terbaru ?? []).map((p: any) => (
            <tr key={p.id}><td>{p.tanggal}</td><td><div style={{ display: "flex", alignItems: "center", gap: ".6rem" }}><Avatar jenis="murid" id={p.murid?.master_murid_id} versi={p.murid?.foto_versi} nama={p.murid?.nama ?? ""} ukuran={28} /><span>{p.murid?.nama}</span></div></td><td>{p.tt?.kode} · {p.tt?.uraian}</td><td>{p.poin}</td><td>{p.status}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
