"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";

const S = Number(process.env.SCHOOL_ID ?? 1);
export async function tandaiDijangkau(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi || sesi.peran.includes("siswa")) redirect("/");
  const murid = Number(fd.get("murid")), catatan = String(fd.get("catatan") ?? "").trim() || null;
  const { error } = await (await bkServer()).from("tindak_dini").insert({ school_id: S, murid_id: murid, dibuat_oleh: sesi!.user.id, catatan });
  redirect(error ? "/peringatan-dini?e=" + encodeURIComponent("Belum dapat disimpan.") : "/peringatan-dini?ok=1");
}
