"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { wajibAdmin } from "@/lib/peran";

const S = Number(process.env.SCHOOL_ID ?? 1);
const kembali = (e?: string): never => redirect(e ? `/penugasan-bk?e=${encodeURIComponent(e)}` : "/penugasan-bk?ok=1");

// Guru BK yang sah = guru dengan akun disetujui dan peran guru_bk
async function guruBkSah(sb: any): Promise<Set<number>> {
  const { data: p } = await sb.from("peran_pengguna").select("user_id").eq("school_id", S).eq("peran", "guru_bk").eq("aktif", true);
  const ids = (p ?? []).map((x: any) => x.user_id);
  if (!ids.length) return new Set();
  const { data: g } = await sb.from("guru").select("id").eq("school_id", S).in("user_id", ids);
  return new Set((g ?? []).map((x: any) => x.id as number));
}

export async function simpanUtama(fd: FormData) {
  await wajibAdmin();
  const tahun = String(fd.get("tahun"));
  const sb = await bkServer();
  const sah = await guruBkSah(sb);
  const baris: any[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("r_") || !v) continue;
    const guru = Number(v);
    if (!sah.has(guru)) kembali("Ada guru yang bukan guru BK. Periksa menu Pengaturan peran.");
    baris.push({ school_id: S, guru_id: guru, rombel_id: Number(k.slice(2)), tahun_ajaran: tahun, peran: "utama" });
  }
  const del = await sb.from("penugasan_bk").delete().eq("school_id", S).eq("tahun_ajaran", tahun).eq("peran", "utama");
  if (del.error) kembali(del.error.message);
  if (baris.length) { const { error } = await sb.from("penugasan_bk").insert(baris); if (error) kembali(error.message); }
  kembali();
}

export async function tambahPengganti(fd: FormData) {
  await wajibAdmin();
  const sb = await bkServer();
  const guru = Number(fd.get("guru")), rombel = Number(fd.get("rombel")), sampai = String(fd.get("sampai") ?? "");
  if (!guru || !rombel || !sampai) kembali("Lengkapi guru, rombel, dan tanggal berakhir.");
  if (!(await guruBkSah(sb)).has(guru)) kembali("Guru ini bukan guru BK.");
  const { error } = await sb.from("penugasan_bk").insert({
    school_id: S, guru_id: guru, rombel_id: rombel, tahun_ajaran: String(fd.get("tahun")), peran: "pengganti", berlaku_sampai: sampai,
  });
  kembali(error ? (error.code === "23505" ? "Penugasan pengganti itu sudah ada." : error.message) : undefined);
}

export async function hapusPengganti(fd: FormData) {
  await wajibAdmin();
  const { error } = await (await bkServer()).from("penugasan_bk").delete().eq("id", Number(fd.get("id"))).eq("peran", "pengganti");
  kembali(error?.message);
}
