"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";

export async function batalkanSurat(fd: FormData) {
  const id = Number(fd.get("id"));
  await (await bkServer()).from("surat_keluar").update({ status: "dibatalkan" }).eq("id", id);
  redirect(`/surat/${id}`);
}
