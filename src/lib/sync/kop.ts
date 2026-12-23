// Salinan kop sekolah dari Data Induk ke kolom yang sudah ada: bk.pengaturan_surat (kop_gambar, kop_lebar, kop_tinggi).
// Hanya dipakai di server. Tidak pernah melempar galat, agar sinkron data lain tidak ikut gagal.
import { createClient } from "@supabase/supabase-js";
import { periksaGambar } from "@/lib/gambar";

// Dipakai bila master.sekolah belum mengisi kop_bucket / kop_path
const BUCKET_BAWAAN = "Kop_sekolah";
const PATH_BAWAAN = "Kop_Sekolah_HD_2511x456.png";

export type HasilKop = { ok: boolean; pesan: string };

export async function sinkronKop(sb: any, schoolId: number): Promise<HasilKop> {
  try {
    const induk = createClient(process.env.MASTER_SUPABASE_URL!, process.env.MASTER_SUPABASE_SERVICE_KEY!,
      { db: { schema: process.env.MASTER_SCHEMA ?? "master" }, auth: { persistSession: false, autoRefreshToken: false } });

    let q = induk.from("sekolah").select("kop_bucket,kop_path").not("kop_path", "is", null);
    if (process.env.MASTER_SEKOLAH_ID) q = q.eq("id", process.env.MASTER_SEKOLAH_ID);
    const { data: lokasi } = await q.limit(1).maybeSingle();   // galat (kolom belum ada) => lokasi bawaan
    const bucket = (lokasi as any)?.kop_bucket || BUCKET_BAWAAN;
    const path = (lokasi as any)?.kop_path || PATH_BAWAAN;

    const { data: berkas, error } = await induk.storage.from(bucket).download(path);
    if (error || !berkas) return { ok: false, pesan: `Kop tidak bisa diunduh dari Data Induk (${bucket}/${path}). ${error?.message ?? ""}`.trim() };
    const buf = Buffer.from(await berkas.arrayBuffer());
    const info = periksaGambar(buf);
    if (!info) return { ok: false, pesan: "Berkas kop di Data Induk bukan PNG atau JPEG yang valid." };
    if (buf.length > 2 * 1024 * 1024) return { ok: false, pesan: "Berkas kop di Data Induk lebih dari 2 MB." };

    const gambar = `data:${info.mime};base64,${buf.toString("base64")}`;
    const { data: lama, error: errBaca } = await sb.from("pengaturan_surat").select("kop_gambar").eq("school_id", schoolId).maybeSingle();
    if (errBaca) return { ok: false, pesan: `Gagal membaca pengaturan surat: ${errBaca.message}` };
    if (!lama) return { ok: false, pesan: "Baris pengaturan surat belum ada, kop tidak disimpan." };
    if (lama.kop_gambar === gambar) return { ok: true, pesan: "Kop surat sudah sama dengan Data Induk." };

    const { data: ubah, error: errSimpan } = await sb.from("pengaturan_surat").update({
      kop_gambar: gambar, kop_lebar: info.lebar, kop_tinggi: info.tinggi, kop_diubah_pada: new Date().toISOString(),
    }).eq("school_id", schoolId).select("school_id");
    if (errSimpan || !ubah?.length) return { ok: false, pesan: `Gagal menyimpan kop. ${errSimpan?.message ?? "Tidak ada baris yang berubah."}` };
    return { ok: true, pesan: "Kop surat diperbarui dari Data Induk." };
  } catch (e) {
    return { ok: false, pesan: `Sinkron kop gagal: ${e instanceof Error ? e.message : "galat tak dikenal"}` };
  }
}
