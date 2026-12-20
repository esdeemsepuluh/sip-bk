// Fungsi murni (aman dipakai di server maupun browser).
export type JenisFoto = "murid" | "guru" | "instruktur";
export type UkuranFoto = "foto" | "thumb";
export const JENIS_VALID: JenisFoto[] = ["murid", "guru", "instruktur"];

/** URL stabil. `versi` (foto_versi) membuat cache browser berumur panjang tapi tetap segar saat foto diganti. */
export const urlFoto = (jenis: JenisFoto, id: string, versi: number | null | undefined, ukuran: UkuranFoto = "thumb") =>
  `/api/foto/${jenis}/${id}?u=${ukuran}&v=${versi ?? 0}`;

export const inisial = (nama: string) =>
  nama.trim().split(/\s+/).slice(0, 2).map((k) => k[0]?.toUpperCase() ?? "").join("") || "?";
