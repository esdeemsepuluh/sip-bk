"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";
import { normalisasiWa } from "@/lib/wa";

const S = Number(process.env.SCHOOL_ID ?? 1);
const kembali = (e?: string): never => redirect(e ? `/kontak-wa?e=${encodeURIComponent(e)}` : "/kontak-wa?ok=1");

export async function simpanKontak(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi || sesi.peran.includes("siswa")) redirect("/");
  const untuk = String(fd.get("user") ?? sesi!.user.id);
  if (untuk !== sesi!.user.id && !sesi!.peran.includes("admin")) kembali("Anda hanya dapat mengubah nomor Anda sendiri.");
  const no = normalisasiWa(String(fd.get("no") ?? ""));
  if (!no) kembali("Nomor tidak valid. Contoh: 081234567890.");
  const { error } = await (await bkServer()).from("kontak_wa").upsert({ user_id: untuk, school_id: S, no_wa: no, diperbarui_pada: new Date().toISOString() }, { onConflict: "user_id" });
  kembali(error?.message);
}
