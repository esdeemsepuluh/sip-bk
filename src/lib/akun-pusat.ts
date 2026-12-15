// Akun login siswa disimpan di SATU tempat: Supabase Auth Data Induk.
// Aplikasi lain (SIMGUWA, SIMEKS) memakai email semu dan domain yang sama persis.
import { masterClient, masterAuthAdmin } from "@/lib/supabase/admin";

const HURUF = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // tanpa karakter yang mudah tertukar
export const HARI_BATAS_GANTI = 31;

export const DOMAIN = () => process.env.SISWA_EMAIL_DOMAIN ?? "siswa.bk.example";
export const bersihNisn = (v: unknown) => String(v ?? "").replace(/\D/g, "");
export const emailSiswa = (nisn: string) => `${bersihNisn(nisn)}@${DOMAIN()}`;

export function sandiAcak() {
  const b = new Uint32Array(10); crypto.getRandomValues(b);
  return Array.from(b, (x) => HURUF[x % HURUF.length]).join("");
}

export type AkunPusat = { id: string; email: string; masterMuridId: string | null; wajibGanti: boolean };

// Periksa NISN + kata sandi ke Data Induk. null bila salah.
export async function periksaSandi(nisn: string, sandi: string): Promise<AkunPusat | null> {
  const { data, error } = await masterClient().auth.signInWithPassword({ email: emailSiswa(nisn), password: sandi });
  if (error || !data.user) return null;
  const m = data.user.user_metadata ?? {};
  return { id: data.user.id, email: data.user.email!, masterMuridId: (m.master_murid_id as string) ?? null, wajibGanti: !!m.wajib_ganti_password };
}

// Cari id akun Data Induk dari email. Memakai fungsi SQL bila ada, bila tidak menelusuri daftar pengguna.
export async function idPusatDariEmail(email: string): Promise<string | undefined> {
  const a = masterAuthAdmin();
  const r = await (a as any).rpc("id_user_by_email", { p_email: email });
  if (!r.error && r.data) return r.data as string;
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await a.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) return undefined;
    const u = data.users.find((x) => (x.email ?? "").toLowerCase() === email.toLowerCase());
    if (u) return u.id;
    if (data.users.length < 1000) return undefined;
  }
  return undefined;
}

export type HasilBuat = { id: string; baru: boolean; sandiDipakai: boolean };

// Buat akun siswa di Data Induk. Bila email sudah ada dan sandi belum pernah diganti, sandi diganti ke yang baru
// (supaya CSV tetap benar). Bila sudah pernah diganti siswa, dibiarkan (sandiDipakai=false).
export async function buatAkunPusat(p: { nisn: string; masterMuridId: string | null; sandi: string }): Promise<HasilBuat> {
  const a = masterAuthAdmin();
  const email = emailSiswa(p.nisn);
  const meta = { sumber: "siswa", nisn: bersihNisn(p.nisn), master_murid_id: p.masterMuridId, wajib_ganti_password: true, sandi_awal_pada: new Date().toISOString() };
  const { data, error } = await a.auth.admin.createUser({ email, password: p.sandi, email_confirm: true, user_metadata: meta });
  if (data?.user) return { id: data.user.id, baru: true, sandiDipakai: true };
  if (!/already|registered|exists/i.test(error?.message ?? "")) throw new Error(error?.message ?? "Gagal membuat akun di Data Induk");
  const id = await idPusatDariEmail(email);
  if (!id) throw new Error("Email sudah terdaftar di Data Induk tetapi akun tidak ditemukan");
  const { data: ada } = await a.auth.admin.getUserById(id);
  const sudahGanti = ada?.user?.user_metadata?.wajib_ganti_password === false;
  if (sudahGanti) return { id, baru: false, sandiDipakai: false };
  const { error: e2 } = await a.auth.admin.updateUserById(id, { password: p.sandi, user_metadata: { ...(ada?.user?.user_metadata ?? {}), ...meta } });
  if (e2) throw new Error(e2.message);
  return { id, baru: false, sandiDipakai: true };
}

// Ganti / reset sandi di Data Induk. wajib=true: siswa harus menggantinya saat masuk.
export async function setSandiPusat(masterUserId: string, sandi: string, wajib: boolean) {
  const a = masterAuthAdmin();
  const { data: ada } = await a.auth.admin.getUserById(masterUserId);
  const meta = { ...(ada?.user?.user_metadata ?? {}), wajib_ganti_password: wajib, ...(wajib ? { sandi_awal_pada: new Date().toISOString() } : {}) };
  const { error } = await a.auth.admin.updateUserById(masterUserId, { password: sandi, user_metadata: meta });
  if (error) throw new Error(error.message);
}
