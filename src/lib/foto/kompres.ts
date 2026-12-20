"use client";
/**
 * Kompres foto di BROWSER sebelum dikirim. Menghasilkan dua berkas:
 *  - foto  : 400x400 WebP (target <= 60 KB)  -> halaman profil/detail
 *  - thumb : 128x128 WebP (target <= 12 KB)  -> daftar dan avatar
 * Potongan persegi dibuat agak ke ATAS (wajah biasanya di bagian atas foto berdiri),
 * dan bisa digeser lewat opsi `geser` (0 = paling atas, 1 = paling bawah, default 0.25).
 */
const SISI_FOTO = 400, SISI_THUMB = 128;
const MAKS_FOTO = 60 * 1024, MAKS_THUMB = 12 * 1024;

const keBlob = (c: HTMLCanvasElement, tipe: string, mutu: number) =>
  new Promise<Blob | null>((res) => c.toBlob(res, tipe, mutu));

async function gambarKeBlob(bmp: ImageBitmap, sx: number, sy: number, sisiAsal: number, sisi: number, maks: number) {
  const s = Math.min(sisi, sisiAsal);
  const c = document.createElement("canvas");
  c.width = s; c.height = s;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung pengolahan foto.");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, s, s);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, sx, sy, sisiAsal, sisiAsal, 0, 0, s, s);
  let tipe = "image/webp";
  let blob = await keBlob(c, tipe, 0.8);
  if (!blob || blob.type !== "image/webp") { tipe = "image/jpeg"; blob = await keBlob(c, tipe, 0.8); }
  for (let m = 0.7; blob && blob.size > maks && m >= 0.3; m -= 0.1) blob = await keBlob(c, tipe, m);
  if (!blob) throw new Error("Gagal mengompres foto.");
  return blob;
}

export type HasilKompres = { foto: File; thumb: File; ukuranFoto: number; ukuranThumb: number };

export async function kompresFoto(file: File, opsi: { geser?: number } = {}): Promise<HasilKompres> {
  if (!file.type.startsWith("image/")) throw new Error("Berkas harus berupa gambar (JPG, PNG, atau WebP).");
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error("Foto tidak bisa dibaca. Pakai format JPG, PNG, atau WebP."); }

  const sisiAsal = Math.min(bmp.width, bmp.height);
  const geser = Math.min(1, Math.max(0, opsi.geser ?? 0.25));
  const sx = (bmp.width - sisiAsal) / 2;
  const sy = (bmp.height - sisiAsal) * geser;   // foto tegak: potongan condong ke atas
  const f = await gambarKeBlob(bmp, sx, sy, sisiAsal, SISI_FOTO, MAKS_FOTO);
  const t = await gambarKeBlob(bmp, sx, sy, sisiAsal, SISI_THUMB, MAKS_THUMB);
  bmp.close?.();
  const ext = (b: Blob) => (b.type === "image/webp" ? "webp" : "jpg");
  return {
    foto: new File([f], `foto.${ext(f)}`, { type: f.type }),
    thumb: new File([t], `thumb.${ext(t)}`, { type: t.type }),
    ukuranFoto: f.size, ukuranThumb: t.size,
  };
}

/** Untuk form biasa: ganti <input name="foto"> dengan dua berkas terkompres (foto + thumb). */
export async function kompresFotoDiForm(fd: FormData, nama = "foto", opsi: { geser?: number } = {}) {
  const f = fd.get(nama);
  if (f instanceof File && f.size > 0) {
    const h = await kompresFoto(f, opsi);
    fd.set(nama, h.foto); fd.set("thumb", h.thumb);
  } else { fd.delete(nama); fd.delete("thumb"); }
}
