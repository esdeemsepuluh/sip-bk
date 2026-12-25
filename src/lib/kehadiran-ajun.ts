import { createClient } from "@supabase/supabase-js";

export type HariHadir = { tanggal: string; status: "hadir" | "sakit" | "izin" | "alpa"; terlambat: boolean };

/**
 * Kehadiran langsung dari AJuN (project terpisah) lewat view v_kehadiran_murid_harian.
 * Dibaca di server dengan kunci service role (tidak pernah dikirim ke peramban).
 * Mengembalikan null bila AJuN belum dikonfigurasi atau gagal dibaca -> pemanggil memakai cadangan.
 */
export async function kehadiranDariAjun(masterMuridId: string | null | undefined, dari: string, sampai: string): Promise<HariHadir[] | null> {
  const url = process.env.AJUN_SUPABASE_URL ?? process.env.AJUN_URL, kunci = process.env.AJUN_SUPABASE_SERVICE_KEY;
  if (!url || !kunci || !masterMuridId) return null;
  try {
    const sb = createClient(url, kunci, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await sb.from("v_kehadiran_murid_harian")
      .select("tanggal,status,terlambat")
      .eq("school_id", process.env.AJUN_SCHOOL_ID ?? "1")
      .eq("master_murid_id", masterMuridId)
      .gte("tanggal", dari).lte("tanggal", sampai)
      .order("tanggal").limit(1000);
    if (error) throw new Error(error.message);
    return (data ?? [])
      .filter((x: any) => x.status !== "menunggu") // hari ini sebelum 09:59 belum disimpulkan
      .map((x: any) => ({ tanggal: String(x.tanggal).slice(0, 10), status: x.status, terlambat: !!x.terlambat }));
  } catch (e) {
    console.error("[kehadiran-ajun]", e);
    return null;
  }
}
