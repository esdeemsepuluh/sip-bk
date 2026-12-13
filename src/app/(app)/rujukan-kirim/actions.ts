"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";
import { KATEGORI_RUJUKAN } from "@/lib/layanan";

const S = Number(process.env.SCHOOL_ID ?? 1);

export async function kirimRujukan(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi || !(sesi.peran.includes("guru_wali") || sesi.peran.includes("wali_kelas"))) redirect("/");
  const murid = Number(fd.get("murid")), alasan = String(fd.get("alasan") ?? "").trim();
  const urgensi = ["biasa", "segera", "darurat"].includes(String(fd.get("urgensi"))) ? String(fd.get("urgensi")) : "biasa";
  const kategori = fd.getAll("kategori").map(String).filter((k) => k in KATEGORI_RUJUKAN);
  const tolak = (e: string): never => redirect(`/rujukan-kirim?e=${encodeURIComponent(e)}`);
  if (!murid) tolak("Pilih siswa.");
  if (alasan.length < 5) tolak("Tuliskan alasan atau pengamatan Anda (minimal 5 karakter).");
  const { error } = await (await bkServer()).from("rujukan").insert({ school_id: S, murid_id: murid, dari_user: sesi!.user.id, alasan, urgensi, kategori });
  if (error) tolak("Rujukan belum dapat dikirim: siswa ini di luar kewenangan Anda.");
  redirect("/rujukan-kirim?ok=1");
}
