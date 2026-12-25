// Membaca data presensi dari AJuN (Supabase milik AJuN) hanya-baca, dari sisi server.
// Env: AJUN_URL, AJUN_ANON_KEY, AJUN_SCHOOL_ID, AJUN_JAM_KESIMPULAN (bawaan 09:59).
const U = () => (process.env.AJUN_URL ?? "").replace(/\/$/, "");
const K = () => process.env.AJUN_ANON_KEY || process.env.AJUN_SUPABASE_SERVICE_KEY || "";
export const ajunSiap = () => !!(U() && K());
export const ajunSekolah = () => encodeURIComponent(process.env.AJUN_SCHOOL_ID || "1");

async function rest(path: string, dari?: number) {
  const r = await fetch(`${U()}/rest/v1/${path}`, {
    headers: { apikey: K(), Authorization: `Bearer ${K()}`, ...(dari != null ? { Range: `${dari}-${dari + 999}`, "Range-Unit": "items" } : {}) },
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`AJuN ${r.status} [${path.split("?")[0]}] ${(await r.text()).slice(0, 160)}`);
  return r.json();
}
export async function ajunSemua(path: string, order?: string): Promise<any[]> {
  const hasil: any[] = [];
  for (let dari = 0; dari < 60000; dari += 1000) {
    const sep = path.includes("?") ? "&" : "?";
    const page = await rest(`${path}${order ? `${sep}order=${order}` : ""}`, dari);
    hasil.push(...page);
    if (page.length < 1000) break;
  }
  return hasil;
}
export const ajunSatu = (path: string) => rest(path) as Promise<any[]>;

// ---------- Logika status harian (sama dengan aplikasi AJuN) ----------
export type StatusHari = "H" | "S" | "I" | "TK" | "W" | "N";
export type Presensi = { kelas_id: any; tanggal: string; jam_ke: number | null; created_at: string; records: any };
export type Laporan = { jam_ke: number | null; peta: Map<string, string> };

export const wib = () => new Date(Date.now() + 7 * 3600000);
export const tanggalWib = () => wib().toISOString().slice(0, 10);
export function sudahLewatKesimpulan(iso: string) {
  const hari = tanggalWib();
  if (iso < hari) return true;
  if (iso > hari) return false;
  const [h, m] = (process.env.AJUN_JAM_KESIMPULAN ?? "09:59").split(":").map(Number);
  const n = wib();
  return n.getUTCHours() * 60 + n.getUTCMinutes() >= h * 60 + m;
}

export function jadikanLaporan(rows: Presensi[]): Laporan[] {
  return rows.slice().sort((a, b) => (a.jam_ke != null && b.jam_ke != null && a.jam_ke !== b.jam_ke) ? a.jam_ke - b.jam_ke : +new Date(a.created_at) - +new Date(b.created_at))
    .map((r) => {
      const peta = new Map<string, string>();
      for (const x of Array.isArray(r.records) ? r.records : []) peta.set(String(x.studentId), x.status);
      return { jam_ke: r.jam_ke, peta };
    });
}

export function statusMurid(laporan: Laporan[], muridId: string, lewat: boolean, ubahKe?: string | null) {
  const obs: { jam: number | null; st: string }[] = [];
  for (const r of laporan) { const st = r.peta.get(muridId); if (st) obs.push({ jam: r.jam_ke, st }); }
  const out: { st: StatusHari; terlambat: boolean; jam: Record<number, string> } = { st: "N", terlambat: false, jam: {} };
  obs.forEach((o) => { if (o.jam != null) out.jam[o.jam] = o.st; });
  if (!obs.length) return out;
  const iH = obs.findIndex((o) => o.st === "H");
  if (iH >= 0) { out.st = "H"; out.terlambat = iH > 0; return out; }
  if (obs.some((o) => o.st === "S")) out.st = "S";
  else if (obs.some((o) => o.st === "I")) out.st = "I";
  else { out.st = lewat ? "TK" : "W"; if (ubahKe === "S" || ubahKe === "I") out.st = ubahKe; }
  return out;
}

export const normNama = (s: string) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/** Tabel murid AJuN bisa hanya menyimpan nama kelas; cari ID kelasnya lewat tabel kelas. */
export async function pencariKelas(sid: string) {
  const kelas = await ajunSemua(`kelas?select=*&school_id=eq.${sid}`, "id");
  const perNama = new Map(kelas.map((k: any) => [normNama(k.nama ?? k.name), String(k.id)]));
  return (a: any): string | null => (a.kelas_id != null ? String(a.kelas_id) : perNama.get(normNama(a.kelas)) ?? null);
}
