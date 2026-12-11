import { createClient } from "@supabase/supabase-js";

export type MMurid = { id: string; nis: string | null; nisn: string | null; nama: string; jk: string | null; status: string };
export type MGuru = { id: string; kode: string | null; nama: string; jk: string | null; nip: string | null; status: string };
export type MRombel = { id: string; nama: string; tingkat: string | null; wali_kelas_id: string | null };
export type MAnggota = { murid_id: string; rombel_id: string };
export type MWali = { guru_id: string; murid_id: string; tahun_ajaran: string };
export type DataMaster = {
  murid: MMurid[]; guru: MGuru[]; rombel: MRombel[]; anggota: MAnggota[]; wali: MWali[];
  tglLahirAda: Set<string>;   // hanya penanda ada/tidak; tanggal lahir TIDAK disimpan
};

function masterAdmin() {
  // Semua tabel Data Induk berada di schema "master" (bukan public)
  return createClient(process.env.MASTER_SUPABASE_URL!, process.env.MASTER_SUPABASE_SERVICE_KEY!,
    { db: { schema: process.env.MASTER_SCHEMA ?? "master" }, auth: { persistSession: false, autoRefreshToken: false } });
}

// Ambil semua baris (Supabase membatasi 1000 baris per permintaan)
export async function semua(sb: any, tabel: string, kolom: string, saring?: (q: any) => any): Promise<any[]> {
  const hasil: any[] = [];
  for (let dari = 0; ; dari += 1000) {
    let q = sb.from(tabel).select(kolom).range(dari, dari + 999);
    if (saring) q = saring(q);
    const { data, error } = await q;
    if (error) throw new Error(`${tabel}: ${error.message}`);
    hasil.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return hasil;
}

export async function ambilMaster(): Promise<DataMaster> {
  const sb = masterAdmin();
  const sk = process.env.MASTER_SEKOLAH_ID;
  const perSekolah = (q: any) => (sk ? q.eq("sekolah_id", sk) : q);
  const [m, guru, rombel, anggota, wali] = await Promise.all([
    semua(sb, "murid", "id,nis,nisn,nama,jk,status,tanggal_lahir", perSekolah),
    semua(sb, "guru", "id,kode,nama,jk,nip,status", perSekolah),
    semua(sb, "rombel", "id,nama,tingkat,wali_kelas_id"),
    semua(sb, "keanggotaan_rombel", "murid_id,rombel_id", (q) => q.is("tanggal_selesai", null)),
    semua(sb, "penugasan_guru_wali", "guru_id,murid_id,tahun_ajaran", (q) => perSekolah(q).is("tanggal_selesai", null)),
  ]);
  const tglLahirAda = new Set<string>(m.filter((x) => x.tanggal_lahir).map((x) => x.id));
  const murid: MMurid[] = m.map(({ tanggal_lahir, ...sisa }) => sisa);
  return { murid, guru, rombel, anggota, wali, tglLahirAda };
}

// Tanggal lahir dibaca sesaat hanya untuk membuat kata sandi awal; tidak disimpan di BK.
export async function tglLahirMaster(ids: string[]): Promise<Map<string, string>> {
  const { data, error } = await masterAdmin().from("murid").select("id,tanggal_lahir").in("id", ids);
  if (error) throw new Error("murid: " + error.message);
  return new Map((data ?? []).filter((x: any) => x.tanggal_lahir).map((x: any) => [x.id as string, String(x.tanggal_lahir)]));
}
