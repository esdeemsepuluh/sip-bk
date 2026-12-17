import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";

// Kalender semester dari Master Data (tabel semester: tahun_ajaran, semester GASAL/GENAP, tanggal_mulai, tanggal_selesai).
export type BarisSemester = { sekolah_id: string; tahun_ajaran: string; semester: string; tanggal_mulai: string; tanggal_selesai: string };

// Utama: master.semester. Cadangan: public.sk_semester (isinya sama), bila schema master belum dibuka untuk service_role.
const SUMBER: { schema: string; tabel: string }[] = [
  { schema: process.env.MASTER_SCHEMA ?? "master", tabel: "semester" },
  { schema: "public", tabel: "sk_semester" },
];

async function bacaDariMaster(): Promise<BarisSemester[]> {
  const url = process.env.MASTER_SUPABASE_URL, kunci = process.env.MASTER_SUPABASE_SERVICE_KEY;
  if (!url || !kunci) throw new Error("Env MASTER_SUPABASE_URL / MASTER_SUPABASE_SERVICE_KEY belum diisi");
  let galat = "";
  for (const { schema, tabel } of SUMBER) {
    const sb = createClient(url, kunci, { db: { schema }, auth: { persistSession: false, autoRefreshToken: false } });
    let q = sb.from(tabel).select("sekolah_id,tahun_ajaran,semester,tanggal_mulai,tanggal_selesai").order("tanggal_mulai").limit(1000);
    if (process.env.MASTER_SEKOLAH_ID) q = q.eq("sekolah_id", process.env.MASTER_SEKOLAH_ID);
    const { data, error } = await q;
    if (!error && data && data.length > 0) return data as BarisSemester[];
    galat += `${schema}.${tabel}: ${error?.message ?? "kosong"}; `;
  }
  throw new Error(galat);
}

const cache = unstable_cache(bacaDariMaster, ["kalender-semester-master"], { revalidate: 6 * 3600 });

/** Mengembalikan null bila Master Data tak terjangkau, tidak lengkap, atau memuat >1 sekolah tanpa MASTER_SEKOLAH_ID. */
export async function ambilKalenderSemester(): Promise<BarisSemester[] | null> {
  try {
    const baris = await cache();
    if (new Set(baris.map((b) => b.sekolah_id)).size > 1) return null; // ambigu: isi MASTER_SEKOLAH_ID
    return baris;
  } catch (e) {
    console.error("[kalender-semester]", e);
    return null;
  }
}
