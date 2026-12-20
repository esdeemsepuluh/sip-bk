import { unstable_cache } from "next/cache";
import { bkAdmin } from "@/lib/supabase/admin";
import { ambilPengaturanFoto, type PengaturanFoto } from "./induk";
import { urlFoto } from "./url";
import type { Peran } from "@/lib/peran";

export type IdentitasFoto = { jenis: "murid" | "guru"; masterId: string; bkId: number; nama: string; versi: number };

async function bacaIdentitas(userId: string, siswa: boolean): Promise<IdentitasFoto | null> {
  // Dicari berdasarkan user_id milik sesi yang sedang login (service key dipakai karena unstable_cache tidak boleh membaca cookie).
  const sb = bkAdmin();
  if (siswa) {
    const { data } = await sb.from("murid").select("id,master_murid_id,nama,foto_versi").eq("user_id", userId).maybeSingle();
    return data?.master_murid_id ? { jenis: "murid", masterId: data.master_murid_id as string, bkId: data.id as number, nama: data.nama as string, versi: (data.foto_versi as number) ?? 0 } : null;
  }
  const { data } = await sb.from("guru").select("id,master_guru_id,nama,foto_versi").eq("user_id", userId).maybeSingle();
  return data?.master_guru_id ? { jenis: "guru", masterId: data.master_guru_id as string, bkId: data.id as number, nama: data.nama as string, versi: (data.foto_versi as number) ?? 0 } : null;
}

/** Identitas foto akun yang sedang login. null bila bukan murid/guru atau belum tertaut ke Data Induk.
 *  Di-cache 60 detik per pengguna (dibatalkan lewat revalidateTag("foto-<userId>") saat foto diunggah),
 *  agar setiap perpindahan halaman tidak menambah query. Kegagalan dianggap "tidak berlaku", bukan galat. */
export async function identitasFoto(userId: string, peran: Peran[]): Promise<IdentitasFoto | null> {
  const siswa = peran.includes("siswa");
  try {
    return await unstable_cache(() => bacaIdentitas(userId, siswa), ["identitas-foto", userId, siswa ? "s" : "g"], { revalidate: 60, tags: [`foto-${userId}`] })();
  } catch { return null; }
}

// Pengaturan jarang berubah: simpan 60 detik agar tiap halaman tidak bertanya ke Data Induk.
export const pengaturanFotoCache = unstable_cache(
  async (): Promise<PengaturanFoto> => ambilPengaturanFoto("sipbk"),
  ["pengaturan-foto-sipbk"], { revalidate: 60 },
);

export async function wajibUnggah(id: IdentitasFoto | null): Promise<boolean> {
  if (!id || id.versi > 0) return false;
  try {
    const p = await pengaturanFotoCache();
    return id.jenis === "murid" ? p.wajib_murid : p.wajib_guru;
  } catch { return false; }   // gangguan Data Induk tidak boleh mengunci masuk ke aplikasi
}

export const urlFotoSaya = (id: IdentitasFoto | null) =>
  id && id.versi > 0 ? urlFoto(id.jenis === "murid" ? "murid" : "guru", id.masterId, id.versi, "thumb") : null;
