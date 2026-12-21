"use client";
import { useRef, useState } from "react";
import { kompresFoto } from "@/lib/foto/kompres";
import { unggahMassal, type HasilMassal } from "../actions";

type Baris = { nama: string; kunci: string; status: "antri" | "proses" | HasilMassal["status"]; pesan?: string };
const LABEL: Record<string, string> = { antri: "Antri", proses: "Memproses...", ok: "Berhasil", tidak_cocok: "Tidak cocok", dilewati: "Dilewati", ganda: "Ganda", gagal: "Gagal" };

// Nama berkas tanpa ekstensi dan tanpa akhiran salinan seperti " (1)".
const kunciDari = (n: string) => n.replace(/\.[^.]+$/, "").replace(/\s*\(\d+\)$/, "").trim();

export function Massal() {
  const [jenis, setJenis] = useState<"murid" | "guru">("murid");
  const [timpa, setTimpa] = useState(false);
  const [geser, setGeser] = useState(0.25);
  const [baris, setBaris] = useState<Baris[]>([]);
  const [jalan, setJalan] = useState(false);
  const berkas = useRef<File[]>([]);

  const ubah = (i: number, p: Partial<Baris>) => setBaris((b) => b.map((x, j) => (j === i ? { ...x, ...p } : x)));

  function pilih(fl: FileList | null) {
    const arr = Array.from(fl ?? []).filter((f) => f.type.startsWith("image/"));
    berkas.current = arr;
    setBaris(arr.map((f) => ({ nama: f.name, kunci: kunciDari(f.name), status: "antri" })));
  }

  async function mulai() {
    setJalan(true);
    let next = 0;
    const kerja = async () => {
      while (next < berkas.current.length) {
        const i = next++;
        const f = berkas.current[i];
        if (baris[i]?.status === "ok") continue;
        ubah(i, { status: "proses", pesan: undefined });
        try {
          const h = await kompresFoto(f, { geser });
          const fd = new FormData();
          fd.set("jenis", jenis); fd.set("kunci", kunciDari(f.name)); fd.set("timpa", timpa ? "1" : "0");
          fd.set("foto", h.foto); fd.set("thumb", h.thumb);
          const r = await unggahMassal(fd);
          ubah(i, { status: r.status, pesan: r.pesan });
        } catch (e: any) {
          ubah(i, { status: "gagal", pesan: e?.message ?? "Kesalahan" });
        }
      }
    };
    await Promise.all([kerja(), kerja(), kerja()]);
    setJalan(false);
  }

  const hitung = (s: string) => baris.filter((b) => b.status === s).length;
  const selesai = baris.filter((b) => b.status !== "antri" && b.status !== "proses").length;

  return (
    <div style={{ maxWidth: 900 }}>
      <p>Pilih banyak foto sekaligus. <strong>Nama berkas harus berupa NISN</strong> (murid), misalnya <code>0012345678.jpg</code>, atau NIP/kode guru. Foto dikecilkan otomatis di browser ini sebelum dikirim.</p>
      <div className="bidang"><label>Jenis</label>
        <select value={jenis} onChange={(e) => setJenis(e.target.value as any)} disabled={jalan}>
          <option value="murid">Murid (nama berkas = NISN)</option><option value="guru">Guru (nama berkas = NIP atau kode)</option>
        </select></div>
      <div className="bidang"><label><input type="checkbox" checked={timpa} onChange={(e) => setTimpa(e.target.checked)} disabled={jalan} /> Timpa foto yang sudah ada</label>
        <small>Bila tidak dicentang, orang yang sudah punya foto dilewati.</small></div>
      <div className="bidang"><label htmlFor="geser">Posisi potongan persegi</label>
        <input id="geser" type="range" min={0} max={1} step={0.05} value={geser} onChange={(e) => setGeser(Number(e.target.value))} disabled={jalan} />
        <small>0,25 cocok untuk foto setengah badan. Naikkan ke 0 bila kepala terpotong pada foto berdiri; 0,5 untuk foto sudah berbentuk potret (3x4).</small></div>
      <div className="bidang"><input type="file" accept="image/*" multiple onChange={(e) => pilih(e.target.files)} disabled={jalan} /></div>

      {baris.length > 0 && (
        <>
          <p>
            <button className="tombol" style={{ width: "auto" }} onClick={mulai} disabled={jalan}>{jalan ? "Mengunggah..." : selesai > 0 ? "Ulangi yang belum berhasil" : `Mulai unggah ${baris.length} foto`}</button>
          </p>
          <p>Selesai {selesai} dari {baris.length}. Berhasil {hitung("ok")}, dilewati {hitung("dilewati")}, tidak cocok {hitung("tidak_cocok")}, ganda {hitung("ganda")}, gagal {hitung("gagal")}.</p>
          <div style={{ overflowX: "auto" }}>
            <table className="tabel"><thead><tr><th>Berkas</th><th>Status</th><th>Keterangan</th></tr></thead>
              <tbody>{baris.map((b, i) => (
                <tr key={i}><td>{b.nama}</td>
                  <td style={{ color: b.status === "ok" ? "green" : b.status === "gagal" || b.status === "tidak_cocok" || b.status === "ganda" ? "var(--merah)" : undefined }}>{LABEL[b.status]}</td>
                  <td>{b.pesan}</td></tr>))}</tbody></table>
          </div>
        </>
      )}
    </div>
  );
}
