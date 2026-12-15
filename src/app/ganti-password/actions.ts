"use server";
import { redirect } from "next/navigation";
import { bkAdmin } from "@/lib/supabase/admin";
import { bkServer } from "@/lib/supabase/server";
import { setSandiPusat } from "@/lib/akun-pusat";

export async function gantiSandi(fd: FormData) {
  const baru = String(fd.get("baru") ?? "");
  const ulang = String(fd.get("ulang") ?? "");
  const tolak = (m: string): never => redirect(`/ganti-password?e=${encodeURIComponent(m)}`);

  const sb = await bkServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?sebagai=siswa");

  if (baru.length < 8) tolak("Kata sandi minimal 8 karakter.");
  if (/^\d+$/.test(baru)) tolak("Kata sandi tidak boleh hanya angka. Tambahkan huruf.");
  if (baru !== ulang) tolak("Pengulangan kata sandi tidak sama.");
  if (user!.email && baru.toLowerCase().includes(user!.email.split("@")[0])) tolak("Kata sandi tidak boleh memuat NISN.");

  // Kata sandi disimpan di Data Induk (satu akun untuk semua aplikasi). Diubah lewat server
  // supaya penanda wajib_ganti_password tidak bisa dilewati siswa.
  const masterId = user!.app_metadata?.master_user_id as string | undefined;
  if (!masterId) tolak("Akun belum terhubung ke Data Induk. Keluar, lalu masuk lagi.");
  try {
    await setSandiPusat(masterId!, baru, false);
    const { error } = await bkAdmin().auth.admin.updateUserById(user!.id, { app_metadata: { wajib_ganti_password: false } });
    if (error) throw new Error(error.message);
  } catch {
    tolak("Kata sandi belum bisa diganti. Coba lagi.");
  }

  await sb.auth.refreshSession(); // segarkan token supaya penanda baru terbaca
  redirect("/");
}
