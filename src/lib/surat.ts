export type JenisSurat = "sp1" | "sp2" | "sp3" | "panggilan_ortu";
export const NAMA_JENIS: Record<JenisSurat, string> = {
  sp1: "Surat Peringatan I", sp2: "Surat Peringatan II", sp3: "Surat Peringatan III", panggilan_ortu: "Pemanggilan Orang Tua/Wali",
};
export const HAL: Record<JenisSurat, string> = {
  sp1: "Surat Peringatan I dan Pemanggilan Orang Tua/Wali",
  sp2: "Surat Peringatan II dan Pemanggilan Orang Tua/Wali",
  sp3: "Surat Peringatan III dan Undangan Pertemuan Penentuan Tindak Lanjut",
  panggilan_ortu: "Pemanggilan Orang Tua/Wali",
};
export const ALASAN: Record<string, { label: string; teks: string }> = {
  terlambat: { label: "Keterlambatan berulang", teks: "sering terlambat hadir di sekolah (lebih dari tiga kali)" },
  alpa: { label: "Tidak masuk tanpa keterangan", teks: "tidak masuk sekolah tanpa keterangan sebanyak tiga kali atau lebih" },
  hp: { label: "Penggunaan handphone saat pelajaran", teks: "menggunakan handphone pada jam pelajaran tanpa izin guru pengampu" },
  pembinaan: { label: "Pembinaan sikap dan perilaku", teks: "memerlukan pendampingan terkait sikap dan perilaku di sekolah" },
  lain: { label: "Lainnya (tulis sendiri)", teks: "" },
};

export type IsiSurat = {
  siswa: { nama: string; nisn: string | null; rombel: string; wali_kelas: string | null };
  ta: string; total_poin: number;
  tahap: { nama: string; poin_min: number } | null;
  pelanggaran: { tanggal: string; uraian: string; poin: number }[];
  alasan_teks: string; menemui: string; catatan: string;
};

export const tglPanjang = (d: string | Date) =>
  new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
export const hariTgl = (d: string | Date) =>
  new Date(d).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
export const jam = (d: string | Date) =>
  new Date(d).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).replace(":", ".") + " WIB";

// Susunan isi surat: nada pembinaan, bukan ancaman; keputusan berat tetap di tangan manusia
export function susunIsi(jenis: JenisSurat, isi: IsiSurat) {
  const sp = jenis !== "panggilan_ortu";
  const pembuka = sp
    ? "Dalam rangka pembinaan kedisiplinan peserta didik sesuai Pedoman Peraturan Tata Tertib Murid SMK Negeri 10 Semarang, bersama ini kami sampaikan bahwa peserta didik berikut:"
    : "Sehubungan dengan pembinaan peserta didik di SMK Negeri 10 Semarang, kami mengundang Bapak/Ibu Orang Tua/Wali dari peserta didik berikut:";
  const sesudahIdentitas = sp
    ? `telah mencapai akumulasi ${isi.total_poin} poin pelanggaran pada tahun ajaran ${isi.ta}${isi.tahap ? `, yang sesuai ketentuan berada pada tahap ${isi.tahap.nama} (ambang ${isi.tahap.poin_min} poin)` : ""}. Rincian pelanggaran tercantum pada tabel di bawah ini.`
    : `Kami perlu berkomunikasi dengan Bapak/Ibu karena ananda ${isi.alasan_teks || "memerlukan pendampingan bersama antara sekolah dan orang tua"}.${isi.catatan ? " " + isi.catatan : ""}`;
  const undangan = jenis === "sp3"
    ? "Kami mengundang Bapak/Ibu Orang Tua/Wali untuk hadir pada pertemuan penentuan tindak lanjut bersama Kepala Sekolah, Guru BK, dan Kesiswaan:"
    : "Kami mengundang Bapak/Ibu Orang Tua/Wali untuk hadir pada pertemuan pembinaan guna membicarakan langkah perbaikan bersama:";
  const catatanTahap =
    jenis === "sp1" ? "Peringatan ini bersifat pembinaan. Apabila akumulasi poin mencapai 100, peserta didik akan menerima Surat Peringatan II sesuai tata tertib."
    : jenis === "sp2" ? "Apabila akumulasi poin mencapai 150, peserta didik akan menerima Surat Peringatan III (terakhir) dan sekolah akan menentukan tindak lanjut sesuai tata tertib serta peraturan perundang-undangan yang berlaku."
    : jenis === "sp3" ? "Pada pertemuan tersebut sekolah menyampaikan hasil pembinaan yang telah dilakukan dan membahas tindak lanjut sesuai tata tertib serta peraturan perundang-undangan yang berlaku. Peserta didik dan Bapak/Ibu diberi kesempatan menyampaikan penjelasan. Keputusan akhir ditetapkan setelah pertemuan tersebut."
    : (isi.catatan ? "" : "");
  const berhalangan = "Mohon membawa surat ini. Apabila Bapak/Ibu berhalangan hadir, mohon menghubungi Wali Kelas atau Guru BK untuk menyepakati jadwal pengganti sebelum tanggal pertemuan.";
  const penutup = "Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu dalam mendampingi ananda, kami ucapkan terima kasih.";
  return { sp, sifat: sp ? "Penting" : "Biasa", pembuka, sesudahIdentitas, undangan, catatanTahap, berhalangan, penutup };
}
