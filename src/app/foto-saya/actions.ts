"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { ambilSesi } from "@/lib/peran";
import { bkAdmin } from "@/lib/supabase/admin";
import { simpanFotoInduk } from "@/lib/foto/induk";
import { identitasFoto, pengaturanFotoCache } from "@/lib/foto/saya";

export type HasilUnggah = { ok: boolean; pesan?: string };

export async function unggahFotoSaya(fd: FormData): Promise<HasilUnggah> {
  const sesi = await ambilSesi();
  if (!sesi) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };
  const id = await identitasFoto(sesi.user.id, sesi.peran);
  if (!id) return { ok: false, pesan: "Akunmu belum tertaut ke Data Induk. Hubungi admin." };

  const p = await pengaturanFotoCache();
  const boleh = id.jenis === "murid" ? p.murid_boleh_ganti : p.guru_boleh_ganti;
  if (id.versi > 0 && !boleh) return { ok: false, pesan: "Penggantian foto sedang dikunci admin." };

  const f = fd.get("foto"), t = fd.get("thumb");
  if (!(f instanceof File) || !(t instanceof File) || f.size === 0 || t.size === 0) return { ok: false, pesan: "Foto belum dipilih." };
  if (f.size > 300 * 1024 || t.size > 80 * 1024) return { ok: false, pesan: "Ukuran foto terlalu besar." };

  const r = await simpanFotoInduk(id.jenis, id.masterId, Buffer.from(await f.arrayBuffer()), Buffer.from(await t.arrayBuffer()), id.jenis);
  if (!r.ok) return { ok: false, pesan: r.pesan };

  const { error } = await bkAdmin().from(id.jenis).update({ foto_versi: r.versi }).eq("id", id.bkId);
  if (error) return { ok: false, pesan: "Foto tersimpan, tetapi gagal memperbarui tampilan. Coba muat ulang." };
  revalidateTag(`foto-${sesi.user.id}`);
  revalidatePath("/", "layout");
  return { ok: true };
}
