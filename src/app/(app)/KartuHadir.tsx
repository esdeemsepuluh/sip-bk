"use client";
import { useEffect, useState } from "react";
import { kehadiranHariIni, type HariIni } from "./kehadiran-hari-ini";

export type RingkasHadir = { dari: string; hari: number; hadir: number; sakit: number; izin: number; alpa: number; telat: number; pct: number | null };

/** Kartu kehadiran dengan dua pilihan rentang: T.A. ini dan Semester ini. */
const LABEL: Record<string, { t: string; w: string }> = {
  H: { t: "Hadir", w: "#1f7a4d" }, S: { t: "Sakit", w: "#8a6a00" }, I: { t: "Izin", w: "#8a6a00" },
  TK: { t: "Tanpa keterangan", w: "#b3261e" }, W: { t: "Belum tercatat hadir", w: "#b25e00" }, N: { t: "Presensi belum dimulai", w: "#5b5a7a" }, PKL: { t: "Sedang PKL", w: "#5b5a7a" },
};
const WARNA_JAM: Record<string, string> = { H: "#1f7a4d", S: "#c79a00", I: "#c79a00", A: "#b3261e", TK: "#b3261e" };

/** Status hari ini, diperbarui otomatis tiap 30 detik selama halaman terlihat. */
export function HariIniLive() {
  const [d, setD] = useState<HariIni | null>(null);
  useEffect(() => {
    let batal = false;
    const ambil = () => { if (document.visibilityState === "visible") kehadiranHariIni().then((x) => { if (!batal) setD(x); }).catch(() => {}); };
    ambil();
    const t = setInterval(ambil, 30000);
    document.addEventListener("visibilitychange", ambil);
    return () => { batal = true; clearInterval(t); document.removeEventListener("visibilitychange", ambil); };
  }, []);
  if (!d?.tersedia || !d.st) return null;
  const l = LABEL[d.st] ?? LABEL.N;
  const jam = Object.entries(d.jam ?? {}).sort((a, b) => Number(a[0]) - Number(b[0]));
  const tgl = new Date(d.tanggal + "T00:00:00+07:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
  return (
    <div style={{ border: `2px solid ${l.w}`, borderRadius: 12, padding: ".7rem .9rem", margin: ".2rem 0 .9rem" }} aria-live="polite">
      <div style={{ fontSize: ".85rem", color: "#5b5a7a", display: "flex", alignItems: "center", gap: 6 }}>
        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 99, background: "#1f9d63", display: "inline-block" }} />Hari ini, {tgl}
      </div>
      <div style={{ fontSize: "1.35rem", fontWeight: 700, color: l.w, marginTop: 2 }}>{l.t}{d.st === "H" && d.terlambat ? " (terlambat)" : ""}</div>
      {d.st === "TK" && <p className="awas-teks" style={{ margin: ".3rem 0 0" }}>Belum ada keterangan hari ini. Segera hubungi wali kelas, atau ceritakan kepada guru BK.</p>}
      {d.st === "W" && <p className="kecil-teks" style={{ margin: ".3rem 0 0" }}>Jam pertamamu belum tercatat hadir. Kalau kamu sudah di sekolah, lapor ke guru mapel yang mengajar.</p>}
      {jam.length > 0 && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: ".5rem" }} aria-label="Status per jam pelajaran">
          {jam.map(([j, s]) => <span key={j} title={`Jam ke-${j}: ${s}`} style={{ minWidth: 30, textAlign: "center", padding: "2px 6px", borderRadius: 6, fontSize: ".8rem", fontWeight: 700, color: "#fff", background: WARNA_JAM[s] ?? "#777" }}>{j}{s}</span>)}
        </div>
      )}
      <div className="kecil-teks" style={{ marginTop: ".4rem" }}>Diperbarui {d.diperbarui} WIB</div>
    </div>
  );
}

export function KartuHadir({ ta, smt, awal = "smt" }: { ta: RingkasHadir; smt: RingkasHadir; awal?: "ta" | "smt" }) {
  const [p, setP] = useState<"ta" | "smt">(awal);
  const r = p === "ta" ? ta : smt;
  const tgl = (d: string) => new Date(d + "T00:00:00+07:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const tab = (k: "ta" | "smt", teks: string) => (
    <button type="button" role="tab" aria-selected={p === k} onClick={() => setP(k)}
      style={{ flex: 1, padding: ".45rem .6rem", border: 0, borderRadius: 8, font: "inherit", fontWeight: 600, cursor: "pointer", background: p === k ? "#2a2470" : "transparent", color: p === k ? "#fff" : "#2a2470" }}>{teks}</button>
  );
  return (
    <section className="kartu-hadir" aria-label="Kehadiran">
      <div className="judul-kartu">Kehadiranmu</div>
      <HariIniLive />
      <div role="tablist" aria-label="Rentang kehadiran" style={{ display: "flex", gap: 4, padding: 3, background: "rgba(42,36,112,.08)", borderRadius: 10, margin: ".4rem 0 .7rem" }}>
        {tab("smt", "Semester ini")}{tab("ta", "T.A. ini")}
      </div>
      {r.pct === null ? (
        <p className="kecil-teks">Belum ada data kehadiran sejak {tgl(r.dari)}. Data diperbarui oleh admin sekolah dari presensi harian.</p>
      ) : (
        <>
          <div className="angka-besar">{r.pct}%</div>
          <div className="rincian-hadir">
            <span>Hadir <strong>{r.hadir}</strong></span><span>Sakit <strong>{r.sakit}</strong></span><span>Izin <strong>{r.izin}</strong></span>
            <span className={r.alpa > 0 ? "awas" : ""}>Tanpa keterangan <strong>{r.alpa}</strong></span><span>Terlambat <strong>{r.telat}</strong></span>
          </div>
          {r.alpa > 0 && <p className="awas-teks">Ketidakhadiran tanpa keterangan dapat menambah poin pelanggaran. Bila ada kendala, beri kabar wali kelas atau ceritakan kepada guru BK.</p>}
          <p className="kecil-teks">Dari {r.hari} hari tercatat sejak {tgl(r.dari)}.</p>
        </>
      )}
    </section>
  );
}
