import { masterAuthAdmin } from "@/lib/supabase/admin";
import type { JenisFoto } from "./url";

// Foto disimpan di SATU tempat: bucket privat `foto-induk` di project Master (Data Induk).
export const BUCKET = "foto-induk";
const TABEL: Record<JenisFoto, string> = { murid: "murid", guru: "guru", instruktur: "instruktur_eksternal" };
const MAKS_FOTO = 256 * 1024, MAKS_THUMB = 64 * 1024;

const master = () => masterAuthAdmin();
const db = () => master().schema("master");

export type PengaturanFoto = {
  aplikasi: string; mode: "induk" | "lokal"; wajib_murid: boolean; wajib_guru: boolean;
  murid_boleh_ganti: boolean; guru_boleh_ganti: boolean;
};

export async function ambilPengaturanFoto(aplikasi = "sipbk"): Promise<PengaturanFoto> {
  const { data } = await db().from("pengaturan_foto").select("*").eq("aplikasi", aplikasi).maybeSingle();
  return (data as PengaturanFoto) ?? { aplikasi, mode: "induk", wajib_murid: false, wajib_guru: false, murid_boleh_ganti: true, guru_boleh_ganti: true };
}

// Pemeriksaan dari byte asli (bukan nama/tipe kiriman): hanya WebP atau JPEG.
export function jenisBerkas(b: Buffer): "webp" | "jpg" | null {
  if (b.length > 12 && b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "webp";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  return null;
}

export type RefFoto = { foto_path: string | null; thumb_path: string | null; foto_versi: number };

export async function bacaRefFoto(jenis: JenisFoto, id: string): Promise<RefFoto | null> {
  const { data } = await db().from(TABEL[jenis]).select("foto_path, thumb_path, foto_versi").eq("id", id).maybeSingle();
  return (data as RefFoto) ?? null;
}

/** Simpan foto + thumbnail ke Data Induk, naikkan versi, hapus berkas lama. */
export async function simpanFotoInduk(
  jenis: JenisFoto, id: string, foto: Buffer, thumb: Buffer, oleh: "admin" | "murid" | "guru" | "instruktur" | "migrasi",
): Promise<{ ok: true; versi: number } | { ok: false; pesan: string }> {
  const jf = jenisBerkas(foto), jt = jenisBerkas(thumb);
  if (!jf || !jt) return { ok: false, pesan: "Berkas harus berupa foto WebP atau JPEG hasil kompresi." };
  if (foto.length > MAKS_FOTO || thumb.length > MAKS_THUMB) return { ok: false, pesan: "Ukuran foto terlalu besar setelah kompresi." };

  const lama = await bacaRefFoto(jenis, id);
  if (!lama) return { ok: false, pesan: "Data tidak ditemukan di Data Induk." };
  const versi = (lama.foto_versi ?? 0) + 1;
  const dasar = `${jenis}/${id}`;
  const pf = `${dasar}/v${versi}.${jf}`, pt = `${dasar}/v${versi}-t.${jt}`;
  const st = master().storage.from(BUCKET);

  const up1 = await st.upload(pf, foto, { contentType: jf === "webp" ? "image/webp" : "image/jpeg", upsert: true });
  if (up1.error) return { ok: false, pesan: "Gagal menyimpan foto." };
  const up2 = await st.upload(pt, thumb, { contentType: jt === "webp" ? "image/webp" : "image/jpeg", upsert: true });
  if (up2.error) { await st.remove([pf]); return { ok: false, pesan: "Gagal menyimpan thumbnail." }; }

  const { error } = await db().from(TABEL[jenis]).update({
    foto_path: pf, thumb_path: pt, foto_versi: versi, foto_diperbarui_pada: new Date().toISOString(), foto_oleh: oleh,
  }).eq("id", id);
  if (error) { await st.remove([pf, pt]); return { ok: false, pesan: "Gagal mencatat foto di Data Induk." }; }

  const usang = [lama.foto_path, lama.thumb_path].filter((x): x is string => !!x);
  if (usang.length) await st.remove(usang);
  return { ok: true, versi };
}

export async function hapusFotoInduk(jenis: JenisFoto, id: string): Promise<boolean> {
  const lama = await bacaRefFoto(jenis, id);
  if (!lama) return false;
  const usang = [lama.foto_path, lama.thumb_path].filter((x): x is string => !!x);
  if (usang.length) await master().storage.from(BUCKET).remove(usang);
  const { error } = await db().from(TABEL[jenis]).update({
    foto_path: null, thumb_path: null, foto_versi: (lama.foto_versi ?? 0) + 1, foto_diperbarui_pada: new Date().toISOString(), foto_oleh: null,
  }).eq("id", id);
  return !error;
}

export async function unduhFotoInduk(path: string): Promise<{ data: ArrayBuffer; mime: string } | null> {
  const { data, error } = await master().storage.from(BUCKET).download(path);
  if (error || !data) return null;
  return { data: await data.arrayBuffer(), mime: path.endsWith(".webp") ? "image/webp" : "image/jpeg" };
}
