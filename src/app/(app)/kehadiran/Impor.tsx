"use client";
import { useActionState, useState } from "react";
import { imporBagian, simpanPeriode, type BarisHadir } from "./actions";

function pecahCsv(teks: string): string[][] {
  const awal = teks.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const sep = (awal[0] ?? "").split(";").length > (awal[0] ?? "").split(",").length ? ";" : (awal[0] ?? "").includes("\t") ? "\t" : ",";
  return awal.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")));
}
function rapikanTanggal(t: string) {
  const m = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : t.slice(0, 10);
}

export function FormPeriode({ ta, smt }: { ta: string; smt: string }) {
  const [h, aksi, jalan] = useActionState(simpanPeriode, null);
  return (
    <form action={aksi} className="baris" style={{ flexWrap: "wrap", gap: ".8rem", alignItems: "end" }}>
      <label>Awal tahun ajaran<br /><input type="date" name="ta_mulai" defaultValue={ta} required /></label>
      <label>Awal semester berjalan<br /><input type="date" name="semester_mulai" defaultValue={smt} required /></label>
      <button className="tombol tombol-auto" type="submit" disabled={jalan}>Simpan</button>
      {h && <span className={h.ok ? "info" : "galat"} role="status">{h.pesan}</span>}
    </form>
  );
}

export function ImporKehadiran() {
  const [status, setStatus] = useState("");
  const [rinci, setRinci] = useState<string[]>([]);
  const [jalan, setJalan] = useState(false);

  async function pilih(files: FileList | null) {
    if (!files?.length) return;
    setJalan(true); setRinci([]); setStatus("Membaca berkas…");
    try {
      const semua: BarisHadir[] = [];
      for (const f of [...files]) {
        const t = pecahCsv(await f.text()); if (!t.length) continue;
        const kop = t[0].map((x) => x.toLowerCase());
        const ada = kop.some((k) => k.includes("nisn"));
        const ix = (n: string, d: number) => { const i = kop.findIndex((k) => k.includes(n)); return ada && i >= 0 ? i : d; };
        const iN = ix("nisn", 0), iT = ix("tanggal", 1), iS = ix("status", 2), iL = ix("lambat", 3);
        t.slice(ada ? 1 : 0).forEach((r) => semua.push({ nisn: r[iN] ?? "", tanggal: rapikanTanggal(r[iT] ?? ""), status: r[iS] ?? "", terlambat: /^(1|ya|y|true|t|terlambat)$/i.test(r[iL] ?? "") }));
      }
      if (!semua.length) { setStatus("Berkas kosong."); setJalan(false); return; }
      let masuk = 0, salahT = 0, salahS = 0; const tak = new Set<string>();
      for (let i = 0; i < semua.length; i += 500) {
        setStatus(`Mengimpor ${Math.min(i + 500, semua.length)} dari ${semua.length} baris…`);
        const r = await imporBagian(semua.slice(i, i + 500));
        if (r.galat) { setStatus("Gagal: " + r.galat); setJalan(false); return; }
        masuk += r.masuk; salahT += r.tanggalSalah; salahS += r.statusSalah; r.nisnTakDikenal.forEach((n) => tak.add(n));
      }
      setStatus(`Selesai. ${masuk} catatan kehadiran masuk. Baris dilewati: NISN tidak dikenal ${tak.size}, tanggal salah ${salahT}, status salah ${salahS}.`);
      setRinci([...tak].slice(0, 30));
    } catch (e: any) { setStatus("Gagal: " + (e?.message ?? "berkas tidak terbaca")); }
    setJalan(false);
  }

  return (
    <>
      <input type="file" accept=".csv,.txt,text/csv" multiple disabled={jalan} onChange={(e) => pilih(e.target.files)} aria-label="Berkas CSV kehadiran" />
      {status && <div className="info" style={{ marginTop: ".8rem" }} role="status">{status}</div>}
      {rinci.length > 0 && <details style={{ marginTop: ".5rem" }}><summary>NISN yang tidak dikenal</summary><p>{rinci.join(", ")}</p></details>}
    </>
  );
}

const tambah = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);

export function SinkronAjunPanel({ taMulai, hariIni, siap, terakhir }: { taMulai: string; hariIni: string; siap: boolean; terakhir: string | null }) {
  const [status, setStatus] = useState("");
  const [jalan, setJalan] = useState(false);
  const [belum, setBelum] = useState<{ n: number; daftar: string[] } | null>(null);

  async function jalankan(awal: string) {
    setJalan(true); setBelum(null); let total = 0, hariKelas = 0, n = 0, daftar: string[] = [];
    try {
      for (let a = awal; a <= hariIni; a = tambah(a, 7)) {
        const b = tambah(a, 6) > hariIni ? hariIni : tambah(a, 6);
        setStatus(`Menyinkronkan ${a} sampai ${b}… (${total} catatan masuk)`);
        const { sinkronAjun } = await import("./actions");
        const r = await sinkronAjun(a, b);
        if (r.galat) { setStatus("Gagal: " + r.galat); setJalan(false); return; }
        total += r.baris; hariKelas += r.hariKelas; n = r.jumlahBelumCocok; daftar = r.belumCocok;
      }
      setStatus(`Selesai. ${total} catatan kehadiran diperbarui dari ${awal} sampai ${hariIni}.`);
      setBelum({ n, daftar });
    } catch (e: any) { setStatus("Gagal: " + (e?.message ?? "koneksi terputus")); }
    setJalan(false);
  }

  if (!siap) return <div className="galat">Sinkron AJuN belum aktif. Isi variabel <code>AJUN_URL</code>, <code>AJUN_ANON_KEY</code>, dan <code>AJUN_SCHOOL_ID</code> di server (lihat panduan), lalu redeploy.</div>;
  return (
    <>
      {terakhir && <p>Sinkron terakhir: {new Date(terakhir).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB.</p>}
      <div className="baris" style={{ flexWrap: "wrap", gap: ".5rem" }}>
        <button className="tombol tombol-auto" type="button" disabled={jalan} onClick={() => jalankan(tambah(hariIni, -7))}>Sinkron 7 hari terakhir</button>
        <button className="tombol pelan" type="button" disabled={jalan} onClick={() => jalankan(taMulai)}>Sinkron dari awal tahun ajaran</button>
      </div>
      {status && <div className="info" style={{ marginTop: ".8rem" }} role="status">{status}</div>}
      {belum && belum.n > 0 && (
        <details style={{ marginTop: ".5rem" }} open><summary>{belum.n} murid di AJuN belum cocok dengan siswa SIP-BK (kehadirannya tidak ikut)</summary>
          <p>{belum.daftar.join("; ")}{belum.n > belum.daftar.length ? " …" : ""}</p>
          <p className="kecil-teks">Pencocokan memakai NISN bila ada di AJuN, atau nama lengkap yang sama. Samakan penulisan nama di AJuN, lalu sinkron lagi.</p></details>
      )}
    </>
  );
}
