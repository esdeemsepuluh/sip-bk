"use client";
import { useEffect, useMemo, useRef, useState } from "react";

export type OpsiSiswa = { id: string; nama: string; rombel: string };

const BATAS_TAMPIL = 40;
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'");

/**
 * Kolom pilih siswa yang bisa diketik. Setiap huruf yang diketik langsung
 * menyaring daftar (cocok pada nama maupun rombel, mis. "rpl 3").
 * Nilai yang dikirim ke server tetap id siswa lewat input tersembunyi bernama "murid".
 */
export function PilihSiswa({ siswa, style }: { siswa: OpsiSiswa[]; style?: React.CSSProperties }) {
  const [teks, setTeks] = useState("");
  const [terpilih, setTerpilih] = useState<OpsiSiswa | null>(null);
  const [terbuka, setTerbuka] = useState(false);
  const [sorot, setSorot] = useState(0);
  const kotak = useRef<HTMLDivElement>(null);
  const daftar = useRef<HTMLUListElement>(null);

  const indeks = useMemo(() => siswa.map((s) => ({ s, kunci: norm(`${s.nama} ${s.rombel}`), nama: norm(s.nama) })), [siswa]);

  const hasil = useMemo(() => {
    const kata = norm(teks).split(/\s+/).filter(Boolean);
    if (kata.length === 0) return { baris: indeks.slice(0, BATAS_TAMPIL).map((x) => x.s), total: indeks.length };
    const cocok = indeks.filter((x) => kata.every((k) => x.kunci.includes(k)));
    // Awalan nama didahulukan, lalu urut abjad (urutan asli dari server dipertahankan).
    const skor = (x: (typeof indeks)[number]) => (x.nama.startsWith(kata[0]) ? 0 : x.nama.split(" ").some((w) => w.startsWith(kata[0])) ? 1 : 2);
    const urut = cocok.map((x, i) => ({ x, i, sk: skor(x) })).sort((a, b) => a.sk - b.sk || a.i - b.i);
    return { baris: urut.slice(0, BATAS_TAMPIL).map((o) => o.x.s), total: cocok.length };
  }, [teks, indeks]);

  useEffect(() => { setSorot(0); }, [teks]);

  useEffect(() => {
    const klikLuar = (e: MouseEvent) => { if (kotak.current && !kotak.current.contains(e.target as Node)) setTerbuka(false); };
    document.addEventListener("mousedown", klikLuar);
    return () => document.removeEventListener("mousedown", klikLuar);
  }, []);

  useEffect(() => {
    if (!terbuka) return;
    (daftar.current?.children[sorot] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" });
  }, [sorot, terbuka]);

  const label = (s: OpsiSiswa) => `${s.nama} (${s.rombel})`;
  const pilih = (s: OpsiSiswa) => { setTerpilih(s); setTeks(label(s)); setTerbuka(false); };

  const ubah = (v: string) => {
    setTeks(v);
    setTerbuka(true);
    if (terpilih && v !== label(terpilih)) setTerpilih(null); // ketikan baru membatalkan pilihan lama
  };

  const tombol = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setTerbuka(true); setSorot((i) => Math.min(i + 1, hasil.baris.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSorot((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter" && terbuka) { e.preventDefault(); if (hasil.baris[sorot]) pilih(hasil.baris[sorot]); }
    else if (e.key === "Escape") setTerbuka(false);
  };

  const idDaftar = "daftar-siswa";
  return (
    <div ref={kotak} style={{ position: "relative" }}>
      <input
        id="murid-cari"
        type="text"
        role="combobox"
        aria-expanded={terbuka}
        aria-controls={idDaftar}
        aria-autocomplete="list"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="done"
        placeholder="Ketik nama atau kelas siswa…"
        value={teks}
        onChange={(e) => ubah(e.target.value)}
        onFocus={(e) => { setTerbuka(true); e.currentTarget.select(); }}
        onKeyDown={tombol}
        style={style}
      />
      {/* Nilai yang dikirim; juga memberi validasi "wajib diisi" bawaan peramban bila belum memilih. */}
      <input
        name="murid"
        value={terpilih?.id ?? ""}
        onChange={() => {}}
        required
        tabIndex={-1}
        aria-hidden="true"
        onInvalid={(e) => (e.currentTarget as HTMLInputElement).setCustomValidity("Pilih siswa dari daftar.")}
        onInput={(e) => (e.currentTarget as HTMLInputElement).setCustomValidity("")}
        style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 1, opacity: 0, pointerEvents: "none" }}
      />
      {terbuka && (
        <ul
          id={idDaftar}
          ref={daftar}
          role="listbox"
          style={{ position: "absolute", zIndex: 20, left: 0, right: 0, top: "calc(100% + 4px)", maxHeight: "min(50vh, 320px)", overflowY: "auto", margin: 0, padding: 0, listStyle: "none", background: "var(--putih)", border: "1px solid var(--garis-tebal, var(--garis))", borderRadius: 8, boxShadow: "0 8px 20px -10px rgba(23,22,58,.4)" }}
        >
          {hasil.baris.length === 0 && <li style={{ padding: ".6rem .75rem", color: "var(--abu)" }}>Siswa tidak ditemukan.</li>}
          {hasil.baris.map((s, i) => (
            <li
              key={s.id}
              role="option"
              aria-selected={terpilih?.id === s.id}
              onMouseDown={(e) => { e.preventDefault(); pilih(s); }}
              onMouseEnter={() => setSorot(i)}
              style={{ padding: ".55rem .75rem", cursor: "pointer", background: i === sorot ? "#eeedf8" : "transparent", borderBottom: "1px solid var(--garis)" }}
            >
              {s.nama} <span style={{ color: "var(--abu)" }}>({s.rombel})</span>
            </li>
          ))}
          {hasil.total > hasil.baris.length && (
            <li style={{ padding: ".5rem .75rem", color: "var(--abu)", fontSize: ".85rem" }}>
              Menampilkan {hasil.baris.length} dari {hasil.total} siswa — lanjutkan mengetik untuk mempersempit.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
