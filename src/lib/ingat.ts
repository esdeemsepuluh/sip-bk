// "Ingat saya di perangkat ini". Bila tidak dicentang, cookie login hilang saat peramban ditutup.
export const NAMA_INGAT = "sip_ingat";

export function aturUmur<T extends { maxAge?: number; expires?: unknown }>(nilai: string | undefined, opsi: T): T {
  if (nilai !== "0" || opsi.maxAge === 0) return opsi;   // maxAge 0 = perintah hapus cookie, biarkan
  const { maxAge: _a, expires: _b, ...sisa } = opsi;
  return sisa as T;
}
