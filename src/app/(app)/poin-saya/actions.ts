"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";

export async function ajukanKeberatan(fd: FormData) {
  const id = Number(fd.get("id")), alasan = String(fd.get("alasan") ?? "").trim();
  if (!id || alasan.length < 5) redirect("/poin-saya?e=" + encodeURIComponent("Tuliskan alasan keberatan (minimal 5 karakter)."));
  const sb = await bkServer();
  const { error } = await sb.from("pelanggaran_murid").update({ status: "ditinjau", alasan_keberatan: alasan }).eq("id", id).eq("status", "aktif");
  redirect(error ? "/poin-saya?e=" + encodeURIComponent("Keberatan belum bisa diajukan.") : "/poin-saya?ok=1");
}
