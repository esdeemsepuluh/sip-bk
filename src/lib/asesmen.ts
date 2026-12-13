export type Instrumen = {
  id: number; kode: string; judul: string; deskripsi: string | null; pengantar: string | null;
  tipe: "minat_bakat" | "gaya_belajar" | "kebutuhan" | "lainnya";
  skala: { nilai: number; label: string }[];
  dimensi: { kode: string; nama: string; deskripsi: string; saran: string }[];
  butir: { no: number; teks: string; dimensi: string; risiko?: boolean }[];
  ambang_tinggi: number | null;
};
export type RingkasDimensi = { kode: string; nama: string; deskripsi: string; saran: string; total: number; rata: number; maks: number };

// Rata-rata per dimensi (total dibagi jumlah butir), urut dari tertinggi.
export function ringkasSkor(ins: Instrumen, skor: Record<string, number>): RingkasDimensi[] {
  const maksSkala = Math.max(...ins.skala.map((s) => s.nilai));
  return ins.dimensi.map((d) => {
    const n = ins.butir.filter((b) => b.dimensi === d.kode).length || 1;
    const total = Number(skor?.[d.kode] ?? 0);
    return { ...d, total, rata: total / n, maks: n * maksSkala };
  }).sort((a, b) => b.rata - a.rata);
}

// Dimensi yang menonjol: untuk minat dan gaya belajar = tertinggi (dan yang selisihnya kecil); untuk kebutuhan = di atas ambang.
export function menonjol(ins: Instrumen, r: RingkasDimensi[]): RingkasDimensi[] {
  if (ins.tipe === "kebutuhan") return r.filter((d) => d.rata >= (ins.ambang_tinggi ?? 3));
  const batas = ins.tipe === "minat_bakat" ? 2 : 1;
  const puncak = r[0]?.rata ?? 0;
  return r.filter((d, i) => i < batas || (d.rata >= puncak - 0.001)).slice(0, 3);
}
