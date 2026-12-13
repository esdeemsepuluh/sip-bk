"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";

export async function tandaiSemua() {
  await (await bkServer()).from("notifikasi").update({ dibaca_pada: new Date().toISOString() }).is("dibaca_pada", null);
  redirect("/notifikasi");
}
