// Rentang waktu kehadiran pada beranda siswa. Semua tanggal berupa teks "YYYY-MM-DD" (zona Asia/Jakarta).
export type Rentang = "tahun" | "semester" | "bulan";
export const DAFTAR_RENTANG: { nilai: Rentang; label: string }[] = [
  { nilai: "tahun", label: "Tahun ajaran ini" },
  { nilai: "semester", label: "Semester ini" },
  { nilai: "bulan", label: "Sebulan terakhir" },
];

import type { BarisSemester } from "./kalender-semester";

export const rentangValid = (v: unknown): Rentang => (v === "tahun" || v === "semester" || v === "bulan" ? v : "bulan");

const p2 = (n: number) => String(n).padStart(2, "0");
const fmt = (d: Date) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
const urai = (s: string) => { const [y, m, d] = s.split("-").map(Number); return { y, m, d }; };

/**
 * Awal tahun ajaran = hari Senin di minggu ke-2 Juli, yaitu Senin pertama yang jatuh pada tanggal 8–14 Juli.
 * (2026 -> 13 Juli, 2025 -> 14 Juli.) Ubah di sini bila kalender sekolah memakai aturan lain.
 */
export function awalTahunAjaran(tahun: number): string {
  for (let tgl = 8; tgl <= 14; tgl++) {
    const d = new Date(Date.UTC(tahun, 6, tgl));
    if (d.getUTCDay() === 1) return fmt(d);
  }
  return `${tahun}-07-08`; // tak pernah tercapai
}

/** Hitung tanggal mulai untuk rentang terpilih, berdasarkan "hari ini" (YYYY-MM-DD, WIB). */
export function mulaiRentang(rentang: Rentang, hariIni: string): string {
  const { y, m, d } = urai(hariIni);
  if (rentang === "bulan") return fmt(new Date(Date.UTC(y, m - 1, d - 30)));
  // Tahun ajaran berjalan dimulai pada tahun y bila hari ini sudah melewati awalnya, selain itu tahun y-1.
  const tahunAwal = hariIni >= awalTahunAjaran(y) ? y : y - 1;
  const awalTA = awalTahunAjaran(tahunAwal);
  if (rentang === "tahun") return awalTA;
  // Semester: Gasal mulai awal tahun ajaran; Genap mulai 1 Januari tahun berikutnya.
  const awalGenap = `${tahunAwal + 1}-01-01`;
  return hariIni >= awalGenap ? awalGenap : awalTA;
}

export function labelSemester(hariIni: string): "Gasal" | "Genap" {
  const { y } = urai(hariIni);
  const tahunAwal = hariIni >= awalTahunAjaran(y) ? y : y - 1;
  return hariIni >= `${tahunAwal + 1}-01-01` ? "Genap" : "Gasal";
}

export type InfoRentang = { mulai: string; semester: "Gasal" | "Genap"; sumber: "master" | "aturan" };
const HARI_TOLERANSI = 60; // bila data master berhenti >60 hari sebelum hari ini, pakai aturan cadangan

const tambahHari = (tgl: string, n: number) => { const { y, m, d } = urai(tgl); return fmt(new Date(Date.UTC(y, m - 1, d + n))); };

/**
 * Tanggal mulai rentang. Sumber utama: kalender semester dari Master Data.
 *  - Semester ini  = tanggal_mulai semester yang sedang berjalan (atau yang baru berakhir saat libur).
 *  - Tahun ajaran  = tanggal_mulai semester Gasal pada tahun ajaran yang sama.
 * Bila master tak tersedia / tak mencakup hari ini, dipakai aturan cadangan (Senin minggu ke-2 Juli & 1 Januari).
 */
export function infoRentang(rentang: Rentang, hariIni: string, kalender?: BarisSemester[] | null): InfoRentang {
  const cadangan: InfoRentang = { mulai: mulaiRentang(rentang, hariIni), semester: labelSemester(hariIni), sumber: "aturan" };
  if (!kalender || kalender.length === 0) return cadangan;

  const urut = [...kalender].sort((a, b) => a.tanggal_mulai.localeCompare(b.tanggal_mulai));
  const sekarang = [...urut].reverse().find((b) => b.tanggal_mulai <= hariIni);
  if (!sekarang || hariIni > tambahHari(sekarang.tanggal_selesai, HARI_TOLERANSI)) return cadangan;

  const semester = String(sekarang.semester).toUpperCase() === "GENAP" ? "Genap" : "Gasal";
  if (rentang === "bulan") return { mulai: mulaiRentang("bulan", hariIni), semester, sumber: "master" };
  if (rentang === "semester") return { mulai: sekarang.tanggal_mulai, semester, sumber: "master" };
  const satuTA = urut.filter((b) => b.tahun_ajaran === sekarang.tahun_ajaran);
  const gasal = satuTA.find((b) => String(b.semester).toUpperCase() === "GASAL") ?? satuTA[0];
  return { mulai: gasal.tanggal_mulai, semester, sumber: "master" };
}
