// "Ingat saya": cookie bk_ingat berisi "<1|0>.<batas waktu ms>". 1 = 30 hari; 0 = sampai browser ditutup, maks. 1 hari.
export const COOKIE_INGAT = "bk_ingat";
const HARI = 60 * 60 * 24;

export function nilaiIngat(ingat: boolean) {
  return {
    value: `${ingat ? 1 : 0}.${Date.now() + (ingat ? 30 : 1) * HARI * 1000}`,
    options: {
      httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/",
      ...(ingat ? { maxAge: 30 * HARI } : {}),
    },
  };
}

export const lewatBatas = (nilai?: string) => !!nilai && Number(nilai.split(".")[1]) < Date.now();

/** Menyesuaikan umur cookie sesi Supabase. Penghapusan (nilai kosong) dibiarkan. */
export function opsiSesi<T extends { maxAge?: number; expires?: Date }>(nilai: string | undefined, isi: string, options: T): T {
  if (!nilai || !isi) return options;
  const { maxAge: _a, expires: _b, ...sisa } = options;
  return (nilai.startsWith("1.") ? { ...sisa, maxAge: 30 * HARI } : sisa) as T;
}
