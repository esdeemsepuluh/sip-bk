"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { wajibAdmin } from "@/lib/peran";

const S = Number(process.env.SCHOOL_ID ?? 1);
const MANUAL = ["guru_bk", "kesiswaan", "kepsek", "admin"];
const kembali = (e?: string): never => redirect(e ? `/peran?e=${encodeURIComponent(e)}` : "/peran?ok=1");

export async function tambahPeran(fd: FormData) {
  await wajibAdmin();
  const guruId = Number(fd.get("guru")), peran = String(fd.get("peran"));
  if (!MANUAL.includes(peran) || !guruId) kembali("Pilih guru dan peran.");
  const sb = await bkServer();
  const { data: g } = await sb.from("guru").select("user_id,nama").eq("id", guruId).maybeSingle();
  if (!g?.user_id) kembali("Guru ini belum punya akun yang disetujui.");
  const { error } = await sb.from("peran_pengguna").insert({ user_id: g!.user_id, school_id: S, peran, nama: g!.nama, sumber: "manual" });
  kembali(error ? (error.code === "23505" ? "Guru ini sudah punya peran tersebut." : error.message) : undefined);
}

export async function hapusPeran(fd: FormData) {
  await wajibAdmin();
  const id = Number(fd.get("id"));
  const sb = await bkServer();
  const { data: r } = await sb.from("peran_pengguna").select("id,peran").eq("id", id).maybeSingle();
  if (r?.peran === "admin") {
    const { count } = await sb.from("peran_pengguna").select("id", { count: "exact", head: true })
      .eq("school_id", S).eq("peran", "admin").eq("aktif", true);
    if ((count ?? 0) <= 1) kembali("Admin terakhir tidak boleh dicabut. Tambahkan admin lain dulu.");
  }
  const { error } = await sb.from("peran_pengguna").delete().eq("id", id).eq("sumber", "manual");
  kembali(error?.message);
}
