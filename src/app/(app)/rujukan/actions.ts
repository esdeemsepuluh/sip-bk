"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";

export async function ubahRujukan(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) redirect("/");
  const id = Number(fd.get("id")), status = String(fd.get("status")), tanggapan = String(fd.get("tanggapan") ?? "").trim();
  if (!["diterima", "sedang_ditangani", "selesai"].includes(status)) redirect("/rujukan?e=" + encodeURIComponent("Status tidak valid."));
  if (status === "selesai" && tanggapan.length < 5) redirect("/rujukan?e=" + encodeURIComponent("Tuliskan tanggapan singkat untuk pengirim sebelum menyelesaikan rujukan."));
  const { error } = await (await bkServer()).from("rujukan").update({ status, tanggapan: tanggapan || null, ditangani_oleh: sesi!.user.id }).eq("id", id);
  redirect(error ? "/rujukan?e=" + encodeURIComponent(error.message) : "/rujukan?ok=1");
}
