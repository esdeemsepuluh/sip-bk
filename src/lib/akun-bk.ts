import { bkAdmin } from "@/lib/supabase/admin";
import { HARI_BATAS_GANTI, DOMAIN } from "@/lib/akun-pusat";

export type UserBK = { id: string; email?: string; created_at: string; last_sign_in_at?: string | null; app_metadata: Record<string, any> };

// Semua akun siswa di BK (email semu, app_metadata.sumber = "siswa")
export async function semuaAkunSiswaBK(): Promise<UserBK[]> {
  const a = bkAdmin();
  const hasil: UserBK[] = [];
  for (let page = 1; page <= 30; page++) {
    const { data, error } = await a.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) break;
    hasil.push(...(data.users as any[]).filter((u) => u.app_metadata?.sumber === "siswa"));
    if (data.users.length < 1000) break;
  }
  return hasil;
}

export const kedaluwarsa = (u: UserBK) => {
  const t = Date.parse(u.app_metadata?.sandi_awal_pada ?? u.created_at);
  return Date.now() - t > HARI_BATAS_GANTI * 86400000;
};

export const domainBeda = (u: UserBK) => !(u.email ?? "").toLowerCase().endsWith("@" + DOMAIN().toLowerCase());

export type Ringkas = { legacyBelumMasuk: number; legacyPernahMasuk: number; belumGanti: number; kedaluwarsa: number; emailBeda: number };
export async function ringkasAkunBK(): Promise<Ringkas> {
  const us = await semuaAkunSiswaBK();
  const r: Ringkas = { legacyBelumMasuk: 0, legacyPernahMasuk: 0, belumGanti: 0, kedaluwarsa: 0, emailBeda: 0 };
  for (const u of us) {
    if (domainBeda(u)) r.emailBeda++;
    const pusat = !!u.app_metadata?.master_user_id;
    if (!pusat) { u.last_sign_in_at ? r.legacyPernahMasuk++ : r.legacyBelumMasuk++; continue; }
    if (u.app_metadata?.wajib_ganti_password) { r.belumGanti++; if (kedaluwarsa(u)) r.kedaluwarsa++; }
  }
  return r;
}
