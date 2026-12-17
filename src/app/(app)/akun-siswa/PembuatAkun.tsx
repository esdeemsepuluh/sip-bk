"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { cetakPotongan, cetakTabel, unduhExcel } from "./ekspor-sandi";
import { buatAkunSiswa, resetSandiSiswa, type Acak, type HasilBatch, type HasilReset } from "./actions";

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
  const rombel = [...new Set(acak.map((x) => x.rombel))].sort();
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
          {rombel.map((r) => <option key={r} value={r}>{r}</option>)}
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
function Otomatis({ act, sisaAwal, label, siap = true, selesaiLabel }: { act: (p: HasilBatch | null, f: FormData) => Promise<HasilBatch>; sisaAwal: number; label: string; siap?: boolean; selesaiLabel: string }) {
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
    try {
      while (!henti.current) {
        const r = await act(null, new FormData());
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
