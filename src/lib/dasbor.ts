import { semua } from "@/lib/sync/master";

export type JK = "L" | "P" | "?";
export type PecahJK = { L: number; P: number; "?": number };
const kosong = (): PecahJK => ({ L: 0, P: 0, "?": 0 });
const jk = (v: unknown): JK => { const s = String(v ?? "").trim().toUpperCase(); return s.startsWith("L") ? "L" : s.startsWith("P") ? "P" : "?"; };
const jkMurid = (m: any): JK => jk((Array.isArray(m) ? m[0] : m)?.jk);
const jumlah = (p: PecahJK) => p.L + p.P + p["?"];

export type Dasbor = {
  murid: PecahJK;
  pendampingan: PecahJK;                                   // siswa unik yang punya konsultasi/rujukan/sanksi yang belum selesai
  konsultasiTahap: { kunci: string; label: string; n: PecahJK }[];
  konsultasiKategori: { kunci: string; label: string; n: PecahJK }[];
  merahAktif: number;
  rujukan: { kunci: string; label: string; n: number }[];
  sanksi: { kunci: string; label: string; n: number }[];
  tren: { label: string; n: number }[] | null;
  totalKonsultasi: number; konsultasiSelesai: number;
};

const TAHAP_TIKET: [string, string][] = [["baru", "Baru masuk"], ["diproses", "Sedang ditangani"], ["menunggu_siswa", "Menunggu jawaban siswa"], ["selesai", "Selesai"]];
const TAHAP_RUJUKAN: [string, string][] = [["terkirim", "Terkirim"], ["diterima", "Diterima"], ["sedang_ditangani", "Sedang ditangani"], ["selesai", "Selesai"]];
const TAHAP_SANKSI: [string, string][] = [["menunggu", "Menunggu diproses"], ["diproses", "Sedang diproses"], ["selesai", "Selesai"]];
const KAT: [string, string][] = [["pribadi", "Pribadi"], ["belajar", "Belajar"], ["sosial", "Sosial"], ["karier", "Karier"], ["pkl", "PKL"]];

const aman = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);

/** Ringkasan layanan BK. Memakai klien yang terikat sesi pengguna, jadi RLS otomatis membatasi isinya sesuai wewenang peran. */
export async function ambilDasbor(sb: any): Promise<Dasbor> {
  const sejak = new Date(Date.now() - 8 * 7 * 864e5).toISOString();
  const [murid, tiket, rujukan, sanksi, tren] = await Promise.all([
    aman(semua(sb, "murid", "id,jk", (q: any) => q.eq("status", "aktif").order("id"))),
    aman(semua(sb, "tiket_konsultasi", "id,status,jalur,kategori,murid_id,murid:murid_id(jk)", (q: any) => q.order("id"))),
    aman(semua(sb, "rujukan", "id,status,murid_id,murid:murid_id(jk)", (q: any) => q.order("id"))),
    aman(semua(sb, "sanksi_murid", "id,status,murid_id,murid:murid_id(jk)", (q: any) => q.order("id"))),
    // kolom dibuat_pada belum tentu ada; bila galat, grafik tren dilewati
    Promise.resolve(sb.from("tiket_konsultasi").select("dibuat_pada").gte("dibuat_pada", sejak).limit(5000)).then((r: any) => (r.error ? null : (r.data ?? []))).catch(() => null),
  ]);

  const m = kosong(); for (const x of murid) m[jk((x as any).jk)]++;

  const hitungTahap = (daftar: [string, string][]) => daftar.map(([kunci, label]) => ({ kunci, label, n: kosong() }));
  const tTahap = hitungTahap(TAHAP_TIKET), tKat = hitungTahap(KAT);
  let merah = 0, selesai = 0;
  for (const t of tiket as any[]) {
    const g = jkMurid(t.murid);
    const a = tTahap.find((x) => x.kunci === t.status); if (a) a.n[g]++;
    const b = tKat.find((x) => x.kunci === t.kategori); if (b) b.n[g]++;
    if (t.jalur === "merah" && t.status !== "selesai") merah++;
    if (t.status === "selesai") selesai++;
  }
  const hitung = (daftar: [string, string][], rows: any[]) => daftar.map(([kunci, label]) => ({ kunci, label, n: rows.filter((r) => r.status === kunci).length }));

  const aktif = new Map<number, JK>();
  for (const [rows, akhir] of [[tiket, "selesai"], [rujukan, "selesai"], [sanksi, "selesai"]] as [any[], string][])
    for (const r of rows) if (r.status !== akhir && r.murid_id != null) aktif.set(r.murid_id, jkMurid(r.murid));
  const p = kosong(); for (const g of aktif.values()) p[g]++;

  let seri: Dasbor["tren"] = null;
  if (tren) {
    const minggu = 7 * 864e5, sekarang = Date.now();
    const n = Array(8).fill(0);
    for (const r of tren as any[]) { const i = Math.floor((sekarang - new Date(r.dibuat_pada).getTime()) / minggu); if (i >= 0 && i < 8) n[7 - i]++; }
    seri = n.map((v, i) => { const d = new Date(sekarang - (7 - i) * minggu); return { label: `${d.getDate()}/${d.getMonth() + 1}`, n: v }; });
  }
  return {
    murid: m, pendampingan: p, konsultasiTahap: tTahap, konsultasiKategori: tKat, merahAktif: merah,
    rujukan: hitung(TAHAP_RUJUKAN, rujukan as any[]), sanksi: hitung(TAHAP_SANKSI, sanksi as any[]), tren: seri,
    totalKonsultasi: (tiket as any[]).length, konsultasiSelesai: selesai,
  };
}
export { jumlah };
