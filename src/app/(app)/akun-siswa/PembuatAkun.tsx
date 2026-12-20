"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { cetakPotongan, cetakTabel, unduhExcel } from "./ekspor-sandi";
import { buatAkunSiswa, pratinjauKurang, resetSandiSiswa, resetYangKurang, ringkasRombel, terbitkanPerRombel, type RingkasRombel, type PratinjauKurang, type Acak, type HasilBatch, type HasilReset } from "./actions";

const KUNCI = "sip-bk-sandi-awal";
const muat = (): Acak[] => { try { return JSON.parse(sessionStorage.getItem(KUNCI) ?? "[]"); } catch { return []; } };
const simpan = (a: Acak[]) => { try { sessionStorage.setItem(KUNCI, JSON.stringify(a)); } catch {} };

function unduhCsv(baris: Acak[], nama: string) {
  const urut = [...baris].sort((a, b) => a.rombel.localeCompare(b.rombel) || a.nama.localeCompare(b.nama));
  const csv = "Rombel,Nama,NISN,Kata sandi awal\n" + urut.map((x) => [x.rombel, x.nama, x.nisn, x.sandi].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = nama; a.click();
}

function DaftarSandi({ acak, hapus }: { acak: Acak[]; hapus: () => void }) {
  const rombel = [...new Set(acak.map((x) => x.rombel))].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
  const [pilih, setPilih] = useState("");
  const tampil = pilih ? acak.filter((x) => x.rombel === pilih) : acak;
  if (!acak.length) return null;
  return (
    <section style={{ marginTop: "1.5rem" }}>
      <h3>Kata sandi awal ({acak.length} siswa)</h3>
      <p><strong>Unduh atau cetak sekarang.</strong> Kata sandi tidak disimpan di server dan tidak akan ditampilkan lagi. Daftar ini mencakup semua putaran pembuatan sejak halaman dibuka (tersimpan sementara di tab ini). Bagikan lewat wali kelas, lalu hapus berkasnya.</p>
      <div className="baris" style={{ flexWrap: "wrap", gap: ".5rem" }}>
        <button className="tombol tombol-auto" type="button" onClick={() => unduhCsv(acak, "sandi-awal-semua-rombel.csv")}>Unduh semua (CSV)</button>
        <select value={pilih} onChange={(e) => setPilih(e.target.value)} aria-label="Pilih rombel" style={{ padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }}>
          <option value="">Semua rombel</option>
          {rombel.map((r) => <option key={r} value={r}>{r} ({acak.filter((x) => x.rombel === r).length})</option>)}
        </select>
        <button className="tombol pelan" type="button" disabled={!pilih} onClick={() => unduhCsv(tampil, `sandi-awal-${pilih.replace(/[^\w.-]+/g, "_")}.csv`)}>Unduh rombel ini</button>
        <button className="tombol pelan" type="button" onClick={() => unduhExcel(tampil, pilih ? `sandi-awal-${pilih.replace(/[^\w.-]+/g, "_")}.xlsx` : "sandi-awal-semua-rombel.xlsx")}>Unduh Excel</button>
        <button className="tombol pelan" type="button" onClick={() => cetakTabel(tampil)}>Cetak tabel per rombel</button>
        <button className="tombol pelan" type="button" onClick={() => cetakPotongan(tampil)}>Cetak potongan per siswa</button>
        <button className="tombol pelan" type="button" onClick={() => { if (confirm("Hapus daftar dari layar? Pastikan sudah diunduh atau dicetak.")) hapus(); }}>Hapus dari layar</button>
      </div>
      <table className="tabel" style={{ marginTop: ".8rem" }}>
        <thead><tr><th>Rombel</th><th>Nama</th><th>NISN</th><th>Kata sandi awal</th></tr></thead>
        <tbody>{tampil.slice(0, 300).map((x) => <tr key={x.nisn}><td>{x.rombel}</td><td>{x.nama}</td><td>{x.nisn}</td><td><code>{x.sandi}</code></td></tr>)}</tbody>
      </table>
      {tampil.length > 300 && <small>Menampilkan 300 pertama. CSV memuat semuanya.</small>}
    </section>
  );
}

function useDaftar(h: HasilBatch | null) {
  const [acak, setAcak] = useState<Acak[]>([]);
  useEffect(() => { setAcak(muat()); }, []);
  useEffect(() => {
    if (!h?.acak.length) return;
    setAcak((a) => {
      const peta = new Map(a.map((x) => [x.nisn, x]));
      h.acak.forEach((x) => peta.set(x.nisn, x));
      const baru = [...peta.values()]; simpan(baru); return baru;
    });
  }, [h]);
  return { acak, hapus: () => { setAcak([]); simpan([]); } };
}

function Hasil({ h }: { h: HasilBatch }) {
  return (
    <>
      <div className="info" style={{ marginTop: "1rem" }} role="status">
        Dibuat/diproses: {h.dibuat + h.sudahAda}. Gagal: {h.gagal.length}. Sisa: {h.sisa}.
        {h.sisa > 0 && " Tekan tombol lagi untuk melanjutkan."}
      </div>
      {h.galat && <div className="galat" role="alert">{h.galat}</div>}
      {h.gagal.length > 0 && (
        <details style={{ marginTop: ".5rem" }}><summary>Lihat yang gagal ({h.gagal.length})</summary>
          <ul>{h.gagal.slice(0, 50).map((g, i) => <li key={i}>{g.nama}: {g.alasan}</li>)}</ul></details>
      )}
    </>
  );
}

/** Menjalankan putaran server berulang sampai sisa 0, tanpa perlu menekan tombol lagi. Berhenti bila ditekan Berhenti atau tidak ada kemajuan. */
function Otomatis({ act, sisaAwal, label, siap = true, selesaiLabel, buatForm }: { act: (p: HasilBatch | null, f: FormData) => Promise<HasilBatch>; sisaAwal: number; label: string; siap?: boolean; selesaiLabel: string; buatForm?: (mulai: string) => FormData }) {
  const [h, setH] = useState<HasilBatch | null>(null);
  const [total, setTotal] = useState({ ok: 0, gagal: 0, putaran: 0 });
  const [jalan, setJalan] = useState(false);
  const [alasan, setAlasan] = useState("");
  const henti = useRef(false);
  const kumpul = useRef<Acak[]>([]);
  const { acak, hapus } = useDaftar(h);
  const sisa = h ? h.sisa : sisaAwal;
  const awalSisa = useRef(sisaAwal);

  useEffect(() => {
    if (!jalan) return;
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [jalan]);

  async function mulai() {
    henti.current = false; setJalan(true); setAlasan(""); kumpul.current = [];
    let ok = 0, gagal = 0, putaran = 0, terakhir: HasilBatch | null = null;
    const mulaiIso = new Date().toISOString();
    try {
      while (!henti.current) {
        const r = await act(null, buatForm ? buatForm(mulaiIso) : new FormData());
        putaran++; terakhir = r; setH(r);
        kumpul.current.push(...r.acak);
        ok += r.dibuat + r.sudahAda; gagal += r.gagal.length;
        setTotal({ ok, gagal, putaran });
        if (r.galat) { setAlasan(r.galat); break; }
        if (r.sisa === 0) break;
        if (r.dibuat + r.sudahAda === 0) { setAlasan("Tidak ada kemajuan pada putaran terakhir. Lihat daftar yang gagal, perbaiki, lalu jalankan lagi."); break; }
      }
      if (henti.current) setAlasan("Dihentikan. Tekan tombol lagi untuk melanjutkan; yang sudah dibuat tidak diulang.");
    } catch (e) {
      setAlasan("Koneksi terputus atau server timeout. Kata sandi yang sudah tampil di bawah tetap aman di tab ini. Tekan tombol lagi untuk melanjutkan.");
    }
    setJalan(false);
    if (terakhir && terakhir.sisa === 0 && !henti.current && kumpul.current.length) {
      try { unduhExcel(kumpul.current, "sandi-awal-semua-rombel.xlsx"); } catch {}
    }
  }

  const persen = awalSisa.current > 0 ? Math.min(100, Math.round(((awalSisa.current - sisa) / awalSisa.current) * 100)) : 100;
  return (
    <>
      {!jalan ? (
        <button className="tombol tombol-auto" type="button" onClick={mulai} disabled={sisa === 0 || !siap}>
          {sisa === 0 ? selesaiLabel : `${label} (sisa ${sisa})`}
        </button>
      ) : (
        <div className="baris" style={{ gap: ".6rem", flexWrap: "wrap" }}>
          <button className="tombol tombol-auto" type="button" disabled>Memproses… {persen}% (putaran {total.putaran + 1})</button>
          <button className="tombol pelan" type="button" onClick={() => { henti.current = true; }}>Berhenti setelah putaran ini</button>
        </div>
      )}
      {jalan && <div className="info" style={{ marginTop: ".8rem" }} role="status">Jangan tutup atau muat ulang tab ini. Sisa {sisa} siswa. Berhasil {total.ok}, gagal {total.gagal}. Saat selesai, file Excel berisi semua kata sandi diunduh otomatis.</div>}
      {!jalan && h && <Hasil h={h} />}
      {alasan && <div className="galat" role="alert" style={{ marginTop: ".5rem" }}>{alasan}</div>}
      <DaftarSandi acak={acak} hapus={hapus} />
    </>
  );
}

export function PembuatAkun({ sisaAwal, siap }: { sisaAwal: number; siap: boolean }) {
  return <Otomatis act={buatAkunSiswa} sisaAwal={sisaAwal} siap={siap} label="Buat semua akun siswa" selesaiLabel="Semua akun sudah dibuat" />;
}

export function Pengeluar({ aksi: act, sisaAwal, label }: { aksi: (p: HasilBatch | null, f: FormData) => Promise<HasilBatch>; sisaAwal: number; label: string }) {
  return <Otomatis act={act} sisaAwal={sisaAwal} label={label} selesaiLabel="Selesai" />;
}

/** Melengkapi daftar: siswa yang NISN-nya tidak ada di daftar yang sudah dipegang admin diberi sandi acak baru (hanya yang belum pernah ganti sandi). */
export function LengkapiKurang() {
  const [teks, setTeks] = useState("");
  const [pr, setPr] = useState<PratinjauKurang | null>(null);
  const [cek, setCek] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  async function baca(files: FileList | null) {
    if (!files) return;
    const isi = await Promise.all([...files].map((f) => f.text()));
    setTeks((t) => t + "\n" + isi.join("\n")); setPr(null);
  }
  async function periksa() { setSibuk(true); setPr(await pratinjauKurang(teks)); setCek(false); setSibuk(false); }
  const ragu = pr && pr.belumGanti > 0 && pr.dikenali < pr.belumGanti * 0.5;

  return (
    <>
      <p>Pilih berkas CSV yang sudah Anda unduh sebelumnya (boleh banyak sekaligus), atau tempel kolom NISN dari Excel. Aplikasi mencari siswa yang <strong>belum pernah mengganti sandi</strong> dan NISN-nya tidak ada di daftar itu, lalu membuatkan sandi acak baru. Siswa yang sudah mengganti sandi sendiri tidak disentuh.</p>
      <input type="file" accept=".csv,.txt,text/csv,text/plain" multiple onChange={(e) => baca(e.target.files)} aria-label="Berkas CSV yang sudah dipegang" />
      <textarea value={teks} onChange={(e) => { setTeks(e.target.value); setPr(null); }} rows={4} placeholder="Atau tempel NISN di sini (satu per baris)"
        style={{ display: "block", width: "100%", marginTop: ".6rem", padding: ".55rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
      <div className="baris" style={{ marginTop: ".6rem" }}>
        <button className="tombol pelan" type="button" onClick={periksa} disabled={sibuk || !teks.trim()}>{sibuk ? "Memeriksa…" : "Periksa dulu"}</button>
      </div>
      {pr?.galat && <div className="galat" role="alert" style={{ marginTop: ".6rem" }}>{pr.galat}</div>}
      {pr && !pr.galat && (
        <div className="info" style={{ marginTop: ".8rem" }} role="status">
          NISN terbaca dari daftar Anda: {pr.dikenali}. Akun belum ganti sandi: {pr.belumGanti}. <strong>Tidak ada di daftar Anda: {pr.tidakAda}</strong>
          {pr.perRombel.length > 0 && <> ({pr.perRombel.map((r) => `${r.rombel}: ${r.jumlah}`).join(", ")})</>}.
          {ragu && <div className="galat" style={{ marginTop: ".5rem" }}>Daftar Anda baru mencakup kurang dari separuh akun yang belum ganti sandi. Pastikan semua berkas ikut dipilih, atau ini akan mengeluarkan sandi baru untuk banyak siswa.</div>}
          {pr.tidakAda > 0 && <label style={{ display: "block", marginTop: ".5rem" }}><input type="checkbox" checked={cek} onChange={(e) => setCek(e.target.checked)} /> Sandi lama {pr.tidakAda} siswa ini akan diganti. Saya sudah memeriksa daftarnya.</label>}
        </div>
      )}
      {pr && !pr.galat && pr.tidakAda > 0 && (
        <div style={{ marginTop: ".8rem" }}>
          <Otomatis act={resetYangKurang} sisaAwal={pr.tidakAda} siap={cek} label="Keluarkan sandi baru untuk yang kurang" selesaiLabel="Selesai"
            buatForm={(mulai) => { const f = new FormData(); f.set("pegang", teks); f.set("mulai", mulai); return f; }} />
        </div>
      )}
    </>
  );
}

/** Terbitkan (ulang) sandi awal per kelas atau seluruh siswa. Bisa diulang kapan saja. */
export function TerbitkanPerKelas() {
  const [rm, setRm] = useState<RingkasRombel[] | null>(null);
  const [pilih, setPilih] = useState("");
  const [ganti, setGanti] = useState(false);
  const [ok, setOk] = useState(false);
  const [galat, setGalat] = useState("");
  const muatUlang = () => ringkasRombel().then(setRm).catch((e) => setGalat(e?.message ?? "Gagal memuat daftar kelas"));
  useEffect(() => { muatUlang(); }, []);

  const terpilih = pilih ? rm?.find((r) => String(r.id) === pilih) : null;
  const total = (f: (r: RingkasRombel) => number) => (terpilih ? f(terpilih) : (rm ?? []).reduce((a, r) => a + f(r), 0));
  const jumlah = ganti ? total((r) => r.akun) : total((r) => r.belumGanti);
  const tanpaAkun = total((r) => r.siswa - r.akun);
  const sudahGanti = total((r) => r.akun - r.belumGanti);

  return (
    <>
      <p>Menerbitkan sandi acak baru untuk satu kelas atau semua siswa, lalu mengunduh Excel berisi kelas itu saja. Bisa diulang kapan saja, misalnya bila berkas hilang. Setiap penerbitan <strong>mengganti sandi awal lama</strong> siswa terkait, jadi bagikan hasil yang terbaru.</p>
      {galat && <div className="galat" role="alert">{galat}</div>}
      {!rm ? <p>Memuat daftar kelas…</p> : (
        <>
          <div className="baris" style={{ flexWrap: "wrap", gap: ".5rem" }}>
            <select value={pilih} onChange={(e) => { setPilih(e.target.value); setOk(false); }} aria-label="Pilih kelas"
              style={{ padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }}>
              <option value="">Semua kelas ({rm.reduce((a, r) => a + r.siswa, 0)} siswa)</option>
              {rm.map((r) => <option key={r.id} value={r.id}>{r.nama} ({r.siswa} siswa{r.akun < r.siswa ? `, ${r.siswa - r.akun} belum punya akun` : ""})</option>)}
            </select>
          </div>
          <label style={{ display: "block", marginTop: ".6rem" }}>
            <input type="checkbox" checked={ganti} onChange={(e) => { setGanti(e.target.checked); setOk(false); }} /> Sertakan siswa yang sudah mengganti sandi sendiri ({sudahGanti} siswa). Sandi pilihan mereka akan terhapus.
          </label>
          <div className="info" style={{ marginTop: ".6rem" }} role="status">
            Akan diterbitkan: <strong>{jumlah}</strong> siswa.
            {!ganti && sudahGanti > 0 && <> Dilewati karena sudah ganti sandi sendiri: {sudahGanti}.</>}
            {tanpaAkun > 0 && <> {tanpaAkun} siswa belum punya akun; buat dulu lewat tombol Buat semua akun siswa di atas.</>}
          </div>
          {jumlah > 0 && (
            <>
              <label style={{ display: "block", marginTop: ".6rem" }}><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Saya paham sandi awal lama {jumlah} siswa ini akan diganti.</label>
              <div style={{ marginTop: ".6rem" }}>
                <Otomatis key={`${pilih}-${ganti}`} act={terbitkanPerRombel} sisaAwal={jumlah} siap={ok}
                  label={terpilih ? `Terbitkan sandi ${terpilih.nama}` : "Terbitkan sandi semua siswa"} selesaiLabel="Selesai"
                  buatForm={(mulai) => { const f = new FormData(); f.set("rombel", pilih); f.set("ganti", ganti ? "1" : "0"); f.set("mulai", mulai); return f; }} />
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

export function ResetSandi() {
  const [h, aksi, jalan] = useActionState<HasilReset | null, FormData>(resetSandiSiswa, null);
  return (
    <>
      <form action={aksi} className="baris">
        <input name="nisn" inputMode="numeric" placeholder="NISN siswa" aria-label="NISN siswa" required
          style={{ padding: ".55rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
        <button className="tombol tombol-auto" type="submit" disabled={jalan}>Buat sandi acak baru</button>
      </form>
      {h && (
        <div className={h.nama ? "info" : "galat"} style={{ marginTop: ".8rem" }} role="status">
          {h.pesan} {h.nama && <>({h.nama})</>}
          {h.sandi && <> Kata sandi sementara: <code>{h.sandi}</code> (catat sekarang, tidak ditampilkan lagi).</>}
        </div>
      )}
    </>
  );
}
