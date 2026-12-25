import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { cache } from "react";
import { bkServer } from "@/lib/supabase/server";

export type Peran = "siswa" | "guru_bk" | "guru_wali" | "wali_kelas" | "kesiswaan" | "kepsek" | "admin";
export type MenuItem = { href: string; label: string; tahap: number };

export const NAMA_PERAN: Record<Peran, string> = {
  siswa: "Siswa", guru_bk: "Guru BK", guru_wali: "Guru wali", wali_kelas: "Wali kelas",
  kesiswaan: "Kesiswaan", kepsek: "Kepala sekolah", admin: "Admin",
};

// tahap = tahap pengerjaan modul (1 = sudah ada)
export const MENU: Record<Peran, MenuItem[]> = {
  siswa: [
    { href: "/ketidakhadiran", label: "Ketidakhadiran saya", tahap: 1 },
    { href: "/konsultasi", label: "Konsultasi saya", tahap: 1 },
    { href: "/poin-saya", label: "Poin dan tata tertib", tahap: 1 },
    { href: "/asesmen", label: "Asesmen saya", tahap: 1 },
    { href: "/tata-tertib", label: "Daftar tata tertib", tahap: 1 },
  ],
  guru_bk: [
    { href: "/ketidakhadiran", label: "Rekap ketidakhadiran", tahap: 1 },
    { href: "/antrean", label: "Antrean konsultasi", tahap: 1 },
    { href: "/pelanggaran", label: "Pelanggaran siswa", tahap: 1 },
    { href: "/sanksi", label: "Sanksi dan keberatan", tahap: 1 },
    { href: "/rekap-poin", label: "Rekap poin", tahap: 1 },
    { href: "/surat", label: "Surat peringatan dan panggilan", tahap: 1 },
    { href: "/tata-tertib", label: "Daftar tata tertib", tahap: 1 },
    { href: "/siswa-binaan", label: "Siswa binaan", tahap: 5 },
    { href: "/catatan-bk", label: "Jurnal layanan", tahap: 1 },
    { href: "/rujukan", label: "Rujukan masuk", tahap: 1 },
    { href: "/laporan-bk", label: "Laporan layanan BK", tahap: 1 },
    { href: "/asesmen-bk", label: "Asesmen siswa", tahap: 1 },
    { href: "/peringatan-dini", label: "Peringatan dini", tahap: 1 },
    { href: "/kontak-wa", label: "Kontak WhatsApp", tahap: 1 },
  ],
  guru_wali: [
    { href: "/ketidakhadiran", label: "Rekap ketidakhadiran", tahap: 1 },
    { href: "/rekap-poin", label: "Rekap poin siswa asuh", tahap: 1 },
    { href: "/tata-tertib", label: "Daftar tata tertib", tahap: 1 },
    { href: "/rujukan-kirim", label: "Rujuk ke guru BK", tahap: 1 },
    { href: "/ringkasan", label: "Ringkasan dari guru BK", tahap: 1 },
    { href: "/kontak-wa", label: "Kontak WhatsApp", tahap: 1 },
    { href: "/peringatan-dini", label: "Peringatan dini", tahap: 1 },
  ],
  wali_kelas: [
    { href: "/ketidakhadiran", label: "Rekap ketidakhadiran", tahap: 1 },
    { href: "/pelanggaran", label: "Catat pelanggaran", tahap: 1 },
    { href: "/rekap-poin", label: "Rekap poin rombel", tahap: 1 },
    { href: "/surat", label: "Surat peringatan dan panggilan", tahap: 1 },
    { href: "/tata-tertib", label: "Daftar tata tertib", tahap: 1 },
    { href: "/rujukan-kirim", label: "Rujuk ke guru BK", tahap: 1 },
    { href: "/ringkasan", label: "Ringkasan dari guru BK", tahap: 1 },
    { href: "/kontak-wa", label: "Kontak WhatsApp", tahap: 1 },
    { href: "/peringatan-dini", label: "Peringatan dini", tahap: 1 },
  ],
  kesiswaan: [
    { href: "/ketidakhadiran", label: "Rekap ketidakhadiran", tahap: 1 },
    { href: "/tata-tertib", label: "Tata tertib", tahap: 1 },
    { href: "/rekap-poin", label: "Rekap poin", tahap: 1 },
    { href: "/pelanggaran", label: "Pelanggaran siswa", tahap: 1 },
    { href: "/sanksi", label: "Sanksi dan keberatan", tahap: 1 },
    { href: "/surat", label: "Surat peringatan dan panggilan", tahap: 1 },
    { href: "/pengaturan-surat", label: "Pengaturan surat", tahap: 1 },
    { href: "/kontak-wa", label: "Kontak WhatsApp", tahap: 1 },
    { href: "/peringatan-dini", label: "Peringatan dini", tahap: 1 },
    { href: "/laporan", label: "Laporan layanan BK", tahap: 1 },
  ],
  kepsek: [
    { href: "/ketidakhadiran", label: "Rekap ketidakhadiran", tahap: 1 },
    { href: "/laporan", label: "Laporan layanan BK", tahap: 1 },
    { href: "/kontak-wa", label: "Kontak WhatsApp", tahap: 1 },
  ],
  admin: [
    { href: "/ketidakhadiran", label: "Rekap ketidakhadiran", tahap: 1 },
    { href: "/sinkron", label: "Sinkron data induk", tahap: 1 },
    { href: "/foto-admin", label: "Foto pengguna", tahap: 1 },
    { href: "/akun-guru", label: "Persetujuan akun guru", tahap: 1 },
    { href: "/pengaturan-surat", label: "Pengaturan surat", tahap: 1 },
    { href: "/akun-siswa", label: "Akun siswa", tahap: 1 },
    { href: "/peran", label: "Pengaturan peran", tahap: 1 },
    { href: "/penugasan-bk", label: "Penugasan guru BK", tahap: 1 },
    { href: "/kontak-wa", label: "Kontak WhatsApp", tahap: 1 },
    { href: "/laporan", label: "Laporan layanan BK", tahap: 1 },
  ],
};

// cache() React: layout, halaman, dan aksi dalam SATU permintaan berbagi hasil ini (tanpa getUser dan query peran berulang).
export const ambilSesi = cache(async () => {
  const sb = await bkServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data } = await sb.from("peran_pengguna").select("peran,nama").eq("user_id", user.id).eq("aktif", true);
  const peran = (data ?? []).map((r) => r.peran as Peran);
  return { user, peran, nama: (data?.[0]?.nama as string | undefined) ?? user.email ?? "Pengguna" };
});

export function menuGabungan(peran: Peran[]): MenuItem[] {
  const seen = new Set<string>();
  return peran.flatMap((p) => MENU[p] ?? []).filter((m) => (seen.has(m.href) ? false : (seen.add(m.href), true)));
}

export async function wajibAdmin() {
  const s = await ambilSesi();
  if (!s || !s.peran.includes("admin")) throw new Error("Hanya admin");
  return s;
}

export async function halamanAdmin() {
  const s = await ambilSesi();
  if (!s || !s.peran.includes("admin")) redirect("/");
  return s!;
}

// ---------- Mode peran (tampilan kerja yang sedang dipakai) ----------
export type Mode = "siswa" | "guru" | "guru_bk" | "kesiswaan" | "kepsek" | "admin";
export const NAMA_MODE: Record<Mode, string> = {
  siswa: "Siswa", guru: "Guru", guru_bk: "Guru BK", kesiswaan: "Kesiswaan", kepsek: "Kepala sekolah", admin: "Admin",
};
const URUT: Mode[] = ["siswa", "guru_bk", "guru", "kesiswaan", "kepsek", "admin"];  // admin terakhir: bukan mode awal

export function modeTersedia(peran: Peran[]): Mode[] {
  const s = new Set<Mode>(peran.map((p) => (p === "guru_wali" || p === "wali_kelas" ? "guru" : (p as Mode))));
  return URUT.filter((m) => s.has(m));
}
export const peranDariMode = (m: Mode): Peran[] => (m === "guru" ? ["wali_kelas", "guru_wali"] : [m as Peran]);

export async function modeAktif(peran: Peran[]) {
  const tersedia = modeTersedia(peran);
  const dipilih = (await cookies()).get("peran_aktif")?.value as Mode | undefined;
  const mode = dipilih && tersedia.includes(dipilih) ? dipilih : tersedia[0];   // selalu divalidasi ke peran asli
  return { mode, tersedia, menu: [...menuGabungan(peranDariMode(mode)), { href: "/panduan", label: "Panduan", tahap: 1 }] };
}
