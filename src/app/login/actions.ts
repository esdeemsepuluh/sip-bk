"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { NAMA_INGAT } from "@/lib/ingat";
import { bkAdmin, masterClient } from "@/lib/supabase/admin";
import { bkServer } from "@/lib/supabase/server";
import { bukaSesiBK } from "@/lib/sesi-bk";
import { bersihNisn, emailSiswa, DOMAIN, periksaSandi, buatAkunPusat, setSandiPusat } from "@/lib/akun-pusat";

const SEKOLAH = Number(process.env.SCHOOL_ID ?? 1);
// Kegagalan masuk siswa kembali ke halaman asal: /masuk-siswa bila dari sana, selain itu /login.
const gagal = (pesan: string, sebagai = "guru", dari = ""): never =>
  redirect(dari === "khusus"
    ? `/masuk-siswa?e=${encodeURIComponent(pesan)}`
    : `/login?sebagai=${sebagai}&e=${encodeURIComponent(pesan)}`);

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

async function catatIngat(fd: FormData) {
  const ingat = fd.get("ingat") === "1";
  (await cookies()).set(NAMA_INGAT, ingat ? "1" : "0", { path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production", ...(ingat ? { maxAge: 400 * 86400 } : {}) });
}

// Guru: email + kata sandi DIPERIKSA ke Master Data, lalu dibuatkan sesi BK.
export async function loginGuru(fd: FormData) {
  await catatIngat(fd);
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const sandi = String(fd.get("sandi") ?? "");
  if (!email || !sandi) gagal("Isi email dan kata sandi.");
  // Email semu siswa (NISN@domain) bukan akun guru: arahkan ke Masuk siswa, jangan buat akun BK guru baru.
  if (email.endsWith("@" + DOMAIN().toLowerCase())) gagal("Ini akun siswa. Gunakan menu Masuk sebagai siswa dengan NISN.", "siswa");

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

  if (!(await bukaSesiBK(email))) gagal("Sesi belum bisa dibuat. Coba lagi.");
  redirect("/");
}

// Siswa: NISN + kata sandi DIPERIKSA ke Data Induk (satu akun untuk SIP-BK, SIMGUWA, SIMEKS).
// Sandi awal acak, wajib diganti saat masuk pertama.
export async function loginSiswa(fd: FormData) {
  await catatIngat(fd);
  const dari = String(fd.get("dari") ?? "");
  const nisn = bersihNisn(fd.get("nisn"));
  const sandi = String(fd.get("sandi") ?? "");
  if (!nisn || !sandi) gagal("Isi NISN dan kata sandi.", "siswa", dari);
  const email = emailSiswa(nisn);
  const admin = bkAdmin();
  const { data: m } = await admin.from("murid").select("id,user_id,status,nama").eq("school_id", SEKOLAH).eq("nisn", nisn).maybeSingle();

  const akun = await periksaSandi(nisn, sandi);
  if (akun) {
    if (!m?.user_id || m.status !== "aktif") gagal("Akun belum aktif di SIP-BK. Hubungi admin BK.", "siswa", dari);
    // Tautkan akun BK ke Data Induk dan salin penanda wajib ganti sandi
    await admin.auth.admin.updateUserById(m!.user_id, { app_metadata: { master_user_id: akun.id, wajib_ganti_password: akun.wajibGanti } });
    // Kata sandi sudah terverifikasi & siswa aktif: pastikan baris peran "siswa" ada dan aktif
    // (tanpa ini, akun yang barisnya hilang/nonaktif jatuh ke halaman "menunggu persetujuan").
    const { error: eP } = await admin.from("peran_pengguna").upsert(
      { user_id: m!.user_id, school_id: SEKOLAH, peran: "siswa", nama: m!.nama, sumber: "sinkron", aktif: true },
      { onConflict: "user_id,school_id,peran" });
    if (eP) gagal("Peran siswa belum bisa dipulihkan (" + eP.message + "). Hubungi admin BK.", "siswa", dari);
    // Buka sesi untuk akun BK yang tertaut ke murid ini, memakai email akun itu sendiri (bukan email turunan NISN),
    // agar tidak terbentuk akun BK baru tanpa peran bila email keduanya berbeda.
    const { data: ub } = await admin.auth.admin.getUserById(m!.user_id);
    const emailBK = (ub?.user?.email ?? email).toLowerCase();
    if (!(await bukaSesiBK(emailBK, m!.user_id))) gagal("Sesi belum bisa dibuat. Coba lagi atau hubungi admin BK.", "siswa", dari);
    redirect(akun.wajibGanti ? "/ganti-password" : "/");
  }

  // Akun lama (dibuat sebelum v0.19): sandinya masih di BK. Dipindahkan ke Data Induk saat masuk pertama kali.
  if (m?.user_id && m.status === "aktif") {
    const { data: lama } = await admin.auth.admin.getUserById(m.user_id);
    const u = lama?.user;
    if (u && !u.app_metadata?.master_user_id) {
      if (!u.last_sign_in_at) gagal("Kata sandi awal perlu dikeluarkan ulang oleh admin BK.", "siswa", dari);
      const sb = await bkServer();
      const { error } = await sb.auth.signInWithPassword({ email: (u.email ?? email).toLowerCase(), password: sandi });
      if (!error) {
        const wajib = !!u.app_metadata?.wajib_ganti_password;
        const { data: mm } = await admin.from("murid").select("master_murid_id").eq("id", m.id).maybeSingle();
        try {
          const a = await buatAkunPusat({ nisn, masterMuridId: (mm?.master_murid_id as string) ?? null, sandi });
          if (!a.sandiDipakai) gagal("Akun sudah ada di Data Induk dengan kata sandi lain. Hubungi admin BK.", "siswa", dari);
          await setSandiPusat(a.id, sandi, wajib);
          await admin.auth.admin.updateUserById(m.user_id, { app_metadata: { master_user_id: a.id, wajib_ganti_password: wajib } });
        } catch (e: any) {
          if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e;
          await sb.auth.signOut();
          gagal("Akun belum bisa dipindahkan ke Data Induk. Hubungi admin BK.", "siswa", dari);
        }
        redirect(wajib ? "/ganti-password" : "/");
      }
    }
  }
  gagal("NISN atau kata sandi salah.", "siswa", dari);
}

export async function keluar() {
  const sb = await bkServer();
  await sb.auth.signOut({ scope: "local" });   // hanya perangkat ini
  redirect("/login");
}
