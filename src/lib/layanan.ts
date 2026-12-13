export type Kategori = "pribadi" | "belajar" | "sosial" | "karier" | "pkl";
export const KATEGORI: Record<Kategori, { label: string; ket: string; tips: string[] }> = {
  pribadi: {
    label: "Perasaan atau masalah pribadi", ket: "Stres, sedih, cemas, masalah keluarga, atau hal yang mengganjal",
    tips: [
      "Tarik napas perlahan: hitung 4 saat menarik, tahan 4, lalu hembuskan dalam 6 hitungan. Ulangi lima kali.",
      "Tuliskan apa yang kamu rasakan di kertas. Memberi nama pada perasaan sering membuatnya terasa lebih ringan.",
      "Ceritakan kepada satu orang yang kamu percaya, misalnya keluarga, sahabat, atau guru.",
      "Usahakan tidur cukup, makan teratur, dan bergerak ringan setiap hari.",
    ],
  },
  belajar: {
    label: "Belajar dan nilai", ket: "Sulit konsentrasi, takut ujian, nilai turun, malas belajar",
    tips: [
      "Belajar 25 menit fokus, lalu istirahat 5 menit. Ulangi, dan jauhkan HP selama sesi fokus.",
      "Tulis tiga hal terpenting yang harus selesai hari ini, kerjakan satu per satu.",
      "Bagian yang belum paham, tanyakan ke guru mata pelajaran atau ajak teman belajar bersama.",
    ],
  },
  sosial: {
    label: "Pertemanan dan hubungan", ket: "Konflik dengan teman, merasa dijauhi, masalah pacaran atau pergaulan",
    tips: [
      "Saat emosi, beri jeda dulu sebelum membalas. Bicara setelah tenang.",
      "Sampaikan perasaan dengan kalimat \"Aku merasa ... ketika ...\", bukan menyalahkan.",
      "Bila kamu diancam, dipukul, atau di-bully, jangan dihadapi sendiri: pilih tingkat Darurat dan segera ceritakan kepada guru BK.",
    ],
  },
  karier: {
    label: "Karier dan jurusan", ket: "Bingung arah setelah lulus, minat dan bakat, kuliah atau bekerja",
    tips: [
      "Tuliskan tiga hal yang kamu sukai dan tiga hal yang kamu kuasai, lalu lihat pekerjaan yang menyatukannya.",
      "Tanyakan kepada guru jurusan atau alumni tentang jalur karier, sertifikasi, dan persyaratannya.",
    ],
  },
  pkl: {
    label: "PKL dan dunia kerja", ket: "Persiapan atau masalah saat PKL dan prakerin",
    tips: [
      "Siapkan dokumen dan pelajari profil tempat PKL sebelum berangkat. Catat kegiatan harian.",
      "Komunikasikan kendala kepada pembimbing di tempat PKL dan guru pembimbing sekolah sejak awal.",
      "Bila ada perlakuan yang tidak pantas atau membuatmu tidak aman di tempat PKL, pilih Darurat dan hubungi guru BK segera.",
    ],
  },
};
export const URGENSI = {
  biasa: "Biasa: boleh dibalas dalam beberapa hari",
  segera: "Segera: aku ingin ditanggapi secepatnya (pada jam layanan)",
  darurat: "Darurat: aku merasa tidak aman atau dalam bahaya sekarang",
} as const;
export const STATUS_SISWA: Record<string, string> = {
  baru: "Terkirim, menunggu guru BK", diproses: "Sedang ditangani guru BK",
  menunggu_siswa: "Guru BK sudah membalas, menunggu jawabanmu", selesai: "Selesai",
};
export const BATAS_RAHASIA =
  "Aku paham bahwa isi ceritaku dijaga kerahasiaannya oleh guru BK. Pengecualiannya bila ada bahaya bagi keselamatanku atau orang lain: dalam hal itu guru BK akan melibatkan pihak yang perlu (misalnya orang tua, wali kelas, atau pihak berwenang) supaya kami semua terlindungi.";

export const JENIS_LAYANAN: Record<string, string> = {
  konseling_individu: "Konseling individu",
  konseling_kelompok: "Konseling kelompok",
  bimbingan_klasikal: "Bimbingan klasikal",
  konsultasi_orang_tua: "Konsultasi dengan orang tua/wali",
  kunjungan_rumah: "Kunjungan rumah",
  konferensi_kasus: "Konferensi kasus",
  lainnya: "Lainnya",
};

export const KATEGORI_RUJUKAN: Record<string, string> = {
  kehadiran: "Kehadiran (sering absen/terlambat)", nilai: "Nilai atau semangat belajar menurun", perilaku: "Perilaku di sekolah",
  sosial: "Pertemanan atau pergaulan", keluarga: "Masalah keluarga", emosi: "Kondisi emosi atau kesehatan", lain: "Lainnya",
};

// Lama sejak suatu waktu, dalam bahasa Indonesia singkat (menit/jam/hari)
export function lama(d: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  return m < 60 ? `${m} menit` : m < 1440 ? `${Math.floor(m / 60)} jam` : `${Math.floor(m / 1440)} hari`;
}
