"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { kompresFoto, type HasilKompres } from "@/lib/foto/kompres";
import { unggahFotoSaya } from "./actions";

export function FormFoto({ wajib }: { wajib: boolean }) {
  const router = useRouter();
  const [asal, setAsal] = useState<File | null>(null);
  const [hasil, setHasil] = useState<HasilKompres | null>(null);
  const [geser, setGeser] = useState(0.25);
  const [pratinjau, setPratinjau] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!asal) return;
    let batal = false;
    kompresFoto(asal, { geser }).then((h) => { if (!batal) { setHasil(h); setGalat(null); } })
      .catch((e) => { if (!batal) { setHasil(null); setGalat(e.message); } });
    return () => { batal = true; };
  }, [asal, geser]);

  useEffect(() => {
    if (!hasil) { setPratinjau(null); return; }
    const u = URL.createObjectURL(hasil.foto);
    setPratinjau(u);
    return () => URL.revokeObjectURL(u);
  }, [hasil]);

  function kirim() {
    if (!hasil) return;
    const fd = new FormData();
    fd.set("foto", hasil.foto); fd.set("thumb", hasil.thumb);
    mulai(async () => {
      const r = await unggahFotoSaya(fd);
      if (r.ok) { router.replace("/"); router.refresh(); } else setGalat(r.pesan ?? "Gagal menyimpan foto.");
    });
  }

  return (
    <div>
      {galat && <div className="galat" role="alert">{galat}</div>}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { setAsal(e.target.files?.[0] ?? null); setHasil(null); }} />
      {pratinjau ? (
        <div style={{ textAlign: "center", marginBottom: "1rem" }}>
          <img src={pratinjau} alt="Pratinjau foto" width={200} height={200} style={{ borderRadius: 16, objectFit: "cover", border: "1px solid #ddd" }} />
          <p className="kecil-teks">{hasil ? `${Math.round(hasil.ukuranFoto / 1024)} KB setelah dikompres` : ""}</p>
          <div className="bidang">
            <label htmlFor="geser">Geser posisi (jika kepala terpotong)</label>
            <input id="geser" type="range" min={0} max={1} step={0.05} value={geser} onChange={(e) => setGeser(Number(e.target.value))} />
            <small>Geser ke kiri untuk menaikkan bagian atas foto.</small>
          </div>
        </div>
      ) : (
        <p className="kecil-teks">Pilih foto wajah yang jelas, menghadap depan, berpakaian seragam bila memungkinkan. Ukuran besar tidak masalah, foto dikecilkan otomatis.</p>
      )}
      <button type="button" className="tombol" style={{ marginBottom: ".6rem", background: pratinjau ? "#6b6a8c" : undefined }} onClick={() => input.current?.click()} disabled={sibuk}>
        {pratinjau ? "Pilih foto lain" : "Pilih atau ambil foto"}
      </button>
      {hasil && <button type="button" className="tombol" onClick={kirim} disabled={sibuk}>{sibuk ? "Menyimpan..." : "Simpan foto"}</button>}
      {!wajib && <p style={{ textAlign: "center", marginTop: ".8rem" }}><a href="/">Kembali</a></p>}
    </div>
  );
}
