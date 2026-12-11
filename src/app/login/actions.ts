"use server";
import { redirect } from "next/navigation";
import { bkAdmin, masterClient } from "@/lib/supabase/admin";
import { bkServer } from "@/lib/supabase/server";

const SEKOLAH = Number(process.env.SCHOOL_ID ?? 1);
const gagal = (pesan: string, sebagai = "guru"): never =>
  redirect(`/login?sebagai=${sebagai}&e=${encodeURIComponent(pesan)}`);

async function cariUserLewatAuth(admin: any, email: string): Promise<string | undefined> {
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) return undefined;
    const u = data.users.find((x: any) => (x.email ?? "").toLowerCase() === email);
    if (u) return u.id;
    if (data.users.length < 1000) return undefined;
  }
  return undefined;
}

// Guru: email + kata sandi DIPERIKSA ke Master Data, lalu dibuatkan sesi BK.
export async function loginGuru(fd: FormData) {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const sandi = String(fd.get("sandi") ?? "");
  if (!email || !sandi) gagal("Isi email dan kata sandi.");

  const { data, error } = await masterClient().auth.signInWithPassword({ email, password: sandi });
  if (error || !data.user) gagal("Email atau kata sandi salah, atau email belum diverifikasi di Data Induk.");

  const admin = bkAdmin();
  const { data: akun } = await admin.from("akun_master").select("id,bk_user_id").eq("master_user_id", data.user!.id).maybeSingle();
  let bkId = akun?.bk_user_id as string | undefined;

  if (!bkId) {
    const { data: baru, error: e2 } = await admin.auth.admin.createUser({
      email, email_confirm: true,
      password: crypto.randomUUID() + crypto.randomUUID(),   // tidak dipakai; login selalu lewat Master
      app_metadata: { sumber: "master" },
    });
    if (baru?.user) bkId = baru.user.id;
    else {
      // Akun BK sudah ada (misalnya login sebelumnya gagal mencatat akun_master): pakai yang ada
      const { data: ada } = await admin.rpc("id_user_by_email", { p_email: email });
      if (ada) bkId = ada as string;
      else bkId = await cariUserLewatAuth(admin, email);   // cadangan: lewat Auth API, tanpa schema bk
      if (!bkId) gagal("Akun BK belum bisa dibuat (" + (e2?.message ?? "tidak diketahui") + ").");
    }
  }

  const { error: e4 } = await admin.from("akun_master").upsert(
    { school_id: SEKOLAH, master_user_id: data.user!.id, email, bk_user_id: bkId, login_terakhir: new Date().toISOString() },
    { onConflict: "master_user_id" }
  );
  if (e4) gagal("Akun BK belum tercatat (" + e4.message + "). Periksa schema bk di Exposed schemas, hak akses, dan SCHOOL_ID.");

  const { data: link } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const token = link?.properties?.hashed_token;
  if (!token) gagal("Sesi belum bisa dibuat. Coba lagi.");
  const sb = await bkServer();
  const { error: e3 } = await sb.auth.verifyOtp({ type: "magiclink", token_hash: token! });
  if (e3) gagal("Sesi belum bisa dibuat. Coba lagi.");
  redirect("/");
}

// Siswa: NISN + kata sandi (awal = tanggal lahir DDMMYYYY, wajib diganti).
export async function loginSiswa(fd: FormData) {
  const nisn = String(fd.get("nisn") ?? "").replace(/\D/g, "");
  const sandi = String(fd.get("sandi") ?? "");
  if (!nisn || !sandi) gagal("Isi NISN dan kata sandi.", "siswa");

  const sb = await bkServer();
  const { data, error } = await sb.auth.signInWithPassword({
    email: `${nisn}@${process.env.SISWA_EMAIL_DOMAIN ?? "siswa.bk.example"}`, password: sandi,
  });
  if (error || !data.user) gagal("NISN atau kata sandi salah.", "siswa");
  if (data.user!.app_metadata?.wajib_ganti_password) redirect("/ganti-password");
  redirect("/");
}

export async function keluar() {
  const sb = await bkServer();
  await sb.auth.signOut();
  redirect("/login");
}
