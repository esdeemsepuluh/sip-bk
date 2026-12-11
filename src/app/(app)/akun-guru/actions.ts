"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { wajibAdmin } from "@/lib/peran";

const kembali = (e?: string): never => redirect(e ? `/akun-guru?e=${encodeURIComponent(e)}` : "/akun-guru?ok=1");

export async function setujui(fd: FormData) {
  await wajibAdmin();
  const akun = Number(fd.get("akun")), guru = Number(fd.get("guru"));
  if (!akun || !guru) kembali("Pilih data guru yang sesuai dulu.");
  const { error } = await (await bkServer()).rpc("setujui_tautan", { p_akun: akun, p_guru: guru });
  kembali(error?.message);
}

export async function tolak(fd: FormData) {
  await wajibAdmin();
  const { error } = await (await bkServer()).from("akun_master").update({ status: "ditolak" }).eq("id", Number(fd.get("akun")));
  kembali(error?.message);
}

export async function cabut(fd: FormData) {
  await wajibAdmin();
  const { error } = await (await bkServer()).rpc("cabut_tautan", { p_akun: Number(fd.get("akun")) });
  kembali(error?.message);
}
