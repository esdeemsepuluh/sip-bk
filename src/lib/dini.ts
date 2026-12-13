// Indikasi untuk dijangkau lebih dulu. BUKAN penilaian atau label terhadap siswa.
// Ambang di bawah adalah usulan awal; sebaiknya ditinjau bersama tim BK setelah dicoba satu semester.
export type BarisDini = {
  murid_id: number; nama: string; rombel_id: number | null; poin: number; pelanggaran_14h: number; alpa_tahun: number;
  terlambat_30h: number; konsultasi_30h: number; merah_30h: number; rujukan_terbuka: number; terakhir_dijangkau: string | null;
  alpa_presensi_30h?: number; hari_tercatat_30h?: number; sakit_izin_30h?: number; telat_presensi_30h?: number;
};
export function nilaiDini(b: BarisDini) {
  let skor = 0; const alasan: string[] = [];
  if (b.poin >= 75) { skor += 3; alasan.push(`Poin tahun ini ${b.poin} (mendekati tahap sanksi berat)`); }
  else if (b.poin >= 50) { skor += 2; alasan.push(`Poin tahun ini ${b.poin} (sudah mencapai tahap peringatan)`); }
  else if (b.poin >= 25) { skor += 1; alasan.push(`Poin tahun ini ${b.poin}`); }
  if (b.pelanggaran_14h >= 3) { skor += 2; alasan.push(`${b.pelanggaran_14h} pelanggaran dalam 14 hari terakhir`); }
  const adaPresensi = (b.hari_tercatat_30h ?? 0) > 0;   // bila data presensi AJuN tersedia, pakai itu (lebih akurat dari catatan pelanggaran)
  if (adaPresensi) {
    const alpa = b.alpa_presensi_30h ?? 0, telat = b.telat_presensi_30h ?? 0, si = b.sakit_izin_30h ?? 0;
    if (alpa >= 6) { skor += 3; alasan.push(`Tidak hadir tanpa keterangan ${alpa} hari dalam 30 hari terakhir (presensi)`); }
    else if (alpa >= 3) { skor += 2; alasan.push(`Tidak hadir tanpa keterangan ${alpa} hari dalam 30 hari terakhir (presensi)`); }
    if (telat >= 5) { skor += 1; alasan.push(`Terlambat ${telat} kali dalam 30 hari (presensi)`); }
    if (si >= 8) { skor += 1; alasan.push(`Sakit atau izin ${si} hari dalam 30 hari terakhir`); }
  } else {
    if (b.alpa_tahun >= 3) { skor += 2; alasan.push(`Tidak masuk tanpa keterangan ${b.alpa_tahun} kali tahun ini`); }
    if (b.terlambat_30h >= 5) { skor += 1; alasan.push(`Terlambat ${b.terlambat_30h} kali dalam 30 hari`); }
  }
  if (b.konsultasi_30h >= 3) { skor += 2; alasan.push(`Berkonsultasi ${b.konsultasi_30h} kali dalam 30 hari`); }
  if (b.merah_30h >= 1) { skor += 3; alasan.push("Ada kasus prioritas dalam 30 hari terakhir"); }
  if (b.rujukan_terbuka >= 1) { skor += 1; alasan.push("Ada rujukan yang belum selesai"); }
  const tingkat = skor >= 5 ? "tinggi" : skor >= 3 ? "sedang" : skor >= 1 ? "rendah" : "tidak ada";
  return { skor, alasan, tingkat };
}
