"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";

const S = Number(process.env.SCHOOL_ID ?? 1);
async function guruBk() {
  const s = await ambilSesi();
  if (!s || !s.peran.includes("guru_bk")) redirect("/");
  return { sesi: s!, sb: await bkServer() };
}
const kembali = (e?: string, ok?: string): never => redirect(`/asesmen-bk?${e ? "e=" + encodeURIComponent(e) : "ok=" + (ok ?? "1")}`);

export async function tugaskanAsesmen(fd: FormData) {
  const { sesi, sb } = await guruBk();
  const instrumen = Number(fd.get("instrumen")), mulai = String(fd.get("mulai") ?? ""), selesai = String(fd.get("selesai") ?? "");
  const rombel = fd.getAll("rombel").map(Number).filter(Boolean);
  if (!instrumen || !rombel.length) kembali("Pilih instrumen dan minimal satu rombel.");
  if (!mulai || !selesai || selesai < mulai) kembali("Periksa tanggal mulai dan selesai.");
  const { error } = await sb.from("asesmen_penugasan").insert(rombel.map((r) => ({ school_id: S, instrumen_id: instrumen, rombel_id: r, mulai, selesai, dibuat_oleh: sesi.user.id })));
  kembali(error ? (error.code === "23505" ? "Asesmen ini sudah ditugaskan pada rombel dan tanggal mulai yang sama." : "Penugasan hanya dapat dilakukan untuk rombel dalam penugasan Anda.") : undefined, String(rombel.length));
}

export async function tutupAsesmen(fd: FormData) {
  const { sb } = await guruBk();
  const { error } = await sb.from("asesmen_penugasan").update({ aktif: false }).eq("id", Number(fd.get("id")));
  kembali(error?.message, "tutup");
}
