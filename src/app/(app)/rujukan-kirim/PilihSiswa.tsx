"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/app/Avatar";

export type SiswaPilihan = { id: number; nama: string; kelas: string; master_murid_id: string | null; foto_versi: number | null };

const normal = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

// Pilih siswa dengan mengetik: daftar menyempit mengikuti huruf yang diketik (nama atau kelas), semua siswa tersedia,
// dan daftar bisa digulir lalu diklik. Nilai yang dikirim ke server tetap id siswa (input tersembunyi "murid").
export function PilihSiswa({ siswa, name = "murid" }: { siswa: SiswaPilihan[]; name?: string }) {
  const [teks, setTeks] = useState("");
  const [terpilih, setTerpilih] = useState<SiswaPilihan | null>(null);
  const [buka, setBuka] = useState(false);
  const [aktif, setAktif] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const daftar = useRef<HTMLUListElement>(null);

  const indeks = useMemo(() => siswa.map((s) => ({ s, kunci: normal(`${s.nama} ${s.kelas}`), nama: normal(s.nama) })), [siswa]);
  const hasil = useMemo(() => {
    const q = normal(terpilih ? "" : teks);
    if (!q) return indeks.map((x) => x.s);
    const kata = q.split(" ");
    const cocok = indeks.filter((x) => kata.every((k) => x.kunci.includes(k)));
    // Urutan: nama diawali ketikan, lalu kata dalam nama diawali ketikan, lalu sisanya; di dalam kelompok tetap urut abjad.
    const nilai = (x: (typeof indeks)[number]) => (x.nama.startsWith(q) ? 0 : x.nama.split(" ").some((w) => w.startsWith(kata[0])) ? 1 : 2);
    return cocok.map((x, i) => ({ x, i, n: nilai(x) })).sort((a, b) => a.n - b.n || a.i - b.i).map((o) => o.x.s);
  }, [indeks, teks, terpilih]);

  useEffect(() => { setAktif(0); }, [teks, terpilih]);
  useEffect(() => {
    // Wajib pilih dari daftar: pesan validasi bawaan browser muncul bila belum dipilih saat mengirim.
    input.current?.setCustomValidity(terpilih ? "" : "Pilih siswa dari daftar.");
  }, [terpilih]);
  useEffect(() => {
    if (!buka) return;
    (daftar.current?.children[aktif] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" });
  }, [aktif, buka]);

  const pilih = (s: SiswaPilihan) => { setTerpilih(s); setTeks(`${s.nama} (${s.kelas})`); setBuka(false); };
  const ubah = (v: string) => { setTeks(v); setTerpilih(null); setBuka(true); };
  const tombol = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setBuka(true); setAktif((a) => Math.min(a + 1, hasil.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAktif((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && buka && hasil[aktif]) { e.preventDefault(); pilih(hasil[aktif]); }
    else if (e.key === "Escape") setBuka(false);
  };

  return (
    <div style={{ position: "relative" }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setBuka(false); }}>
      <input type="hidden" name={name} value={terpilih?.id ?? ""} />
      <input
        ref={input} id="murid" type="text" role="combobox" autoComplete="off" required
        aria-expanded={buka} aria-controls="daftar-siswa" aria-autocomplete="list" aria-activedescendant={buka && hasil[aktif] ? `siswa-${hasil[aktif].id}` : undefined}
        placeholder="Ketik nama siswa atau kelas…" value={teks}
        onChange={(e) => ubah(e.target.value)} onFocus={() => setBuka(true)} onKeyDown={tombol}
        style={{ width: "100%", padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }}
      />
      {terpilih && (
        <button type="button" onClick={() => { setTerpilih(null); setTeks(""); setBuka(true); input.current?.focus(); }}
          style={{ position: "absolute", right: 6, top: 6, border: 0, background: "transparent", cursor: "pointer", font: "inherit", color: "var(--ungu, #2a2570)" }}
          aria-label="Ganti siswa">Ganti</button>
      )}
      {buka && (
        <div style={{ position: "absolute", zIndex: 20, left: 0, right: 0, background: "var(--putih, #fff)", border: "1px solid var(--garis)", borderRadius: 6, marginTop: 2, boxShadow: "0 6px 18px rgba(0,0,0,.12)" }}>
          <div style={{ padding: ".3rem .6rem", fontSize: ".8rem", color: "#666", borderBottom: "1px solid var(--garis)" }}>
            {hasil.length === 0 ? "Tidak ada siswa yang cocok." : `${hasil.length.toLocaleString("id-ID")} dari ${siswa.length.toLocaleString("id-ID")} siswa`}
          </div>
          <ul id="daftar-siswa" ref={daftar} role="listbox" style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 280, overflowY: "auto" }}>
            {hasil.map((s, i) => (
              <li key={s.id} id={`siswa-${s.id}`} role="option" aria-selected={terpilih?.id === s.id}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pilih(s)} onMouseMove={() => setAktif(i)}
                style={{ display: "flex", alignItems: "center", gap: ".6rem", padding: ".35rem .6rem", cursor: "pointer", background: i === aktif ? "#ececf8" : "transparent" }}>
                <Avatar jenis="murid" id={s.master_murid_id} versi={s.foto_versi} nama={s.nama} ukuran={28} />
                <span>{s.nama} <small style={{ color: "#666" }}>({s.kelas})</small></span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
