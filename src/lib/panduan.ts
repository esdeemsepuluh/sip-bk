import type { Mode } from "./peran";

export type Panduan = { judul: string; ringkas: string; menu: [string, string][]; langkah: string[] };

const UMUM_AKUN = "Kata sandi SIP-BK sama dengan kata sandi di Data Induk, SIMGUWA, dan SIMEKS. Lupa kata sandi? Minta wali kelas atau admin mengatur ulang.";

export const PANDUAN: Record<Mode, Panduan> = {
  siswa: {
    judul: "Panduan siswa",
    ringkas: "SIP-BK adalah tempat kamu berkonsultasi dengan guru BK, melihat poin tata tertib, dan mengisi asesmen. Isi percakapan hanya dibaca guru BK yang bertugas.",
    menu: [
      ["Konsultasi saya", "Tulis pesan ke guru BK dan baca balasannya."],
      ["Kehadiran", "Di Beranda, lihat persentase hadir dan jumlah sakit, izin, tanpa keterangan, serta terlambat. Pilih Semester ini atau T.A. ini."],
      ["Poin dan tata tertib", "Lihat poin pelanggaranmu, tahap sanksi yang sedang berlaku, dan ajukan keberatan bila ada yang keliru."],
      ["Asesmen saya", "Isi asesmen yang diminta guru BK."],
      ["Daftar tata tertib", "Baca jenis pelanggaran dan poinnya."],
    ],
    langkah: [
      "Masuk dengan NISN dan kata sandi. Saat pertama kali, ganti kata sandi awal dari wali kelas.",
      "Buka menu di pojok kiri atas untuk berpindah halaman.",
      "Tombol akun di bagian bawah menu dipakai untuk keluar.",
    ],
  },
  guru_bk: {
    judul: "Panduan guru BK",
    ringkas: "Kelola konsultasi, pelanggaran, sanksi, rujukan, dan laporan layanan BK.",
    menu: [
      ["Antrean konsultasi", "Pesan siswa yang menunggu balasan. Kasus prioritas muncul sebagai banner merah di atas halaman."],
      ["Pelanggaran siswa", "Catat pelanggaran dan lihat riwayatnya."],
      ["Sanksi dan keberatan", "Tinjau sanksi dan keberatan yang diajukan siswa."],
      ["Rekap poin", "Rekap poin per siswa atau rombel."],
      ["Surat peringatan dan panggilan", "Buat surat peringatan atau panggilan orang tua."],
      ["Jurnal layanan", "Catat layanan BK yang sudah diberikan."],
      ["Rujukan masuk", "Rujukan dari guru wali atau wali kelas."],
      ["Asesmen siswa", "Kirim dan lihat hasil asesmen."],
      ["Peringatan dini", "Siswa yang mendekati ambang poin atau perlu perhatian."],
      ["Laporan layanan BK", "Rekap layanan untuk pelaporan."],
      ["Kontak WhatsApp", "Daftar kontak untuk menghubungi pihak terkait."],
    ],
    langkah: [
      "Mulai hari dari Antrean konsultasi, balas kasus prioritas lebih dulu.",
      "Catat tindak lanjut di Jurnal layanan setelah bertemu siswa.",
      "Pakai Laporan layanan BK untuk rekap akhir periode.",
    ],
  },
  guru: {
    judul: "Panduan guru wali / wali kelas",
    ringkas: "Pantau poin siswa asuh atau rombel, catat pelanggaran (wali kelas), dan rujuk siswa ke guru BK.",
    menu: [
      ["Catat pelanggaran / Rekap poin", "Wali kelas mencatat pelanggaran yang diizinkan dan melihat rekap poin rombelnya. Guru wali melihat rekap siswa asuhnya."],
      ["Surat peringatan dan panggilan", "Buat surat untuk siswa rombel (wali kelas)."],
      ["Rujuk ke guru BK", "Kirim siswa yang perlu pendampingan ke guru BK, lengkap dengan alasannya."],
      ["Ringkasan dari guru BK", "Baca ringkasan tindak lanjut dari guru BK untuk siswa Anda."],
      ["Peringatan dini", "Siswa yang perlu perhatian lebih awal."],
      ["Daftar tata tertib", "Rujukan jenis pelanggaran dan poin."],
      ["Kontak WhatsApp", "Kontak untuk menghubungi pihak terkait."],
    ],
    langkah: [
      "Lihat Peringatan dini secara berkala.",
      "Bila siswa butuh bantuan konseling, pakai Rujuk ke guru BK, bukan catatan pelanggaran.",
      "Isi percakapan konsultasi siswa tidak tampil di sini. Anda hanya menerima ringkasan.",
    ],
  },
  kesiswaan: {
    judul: "Panduan kesiswaan",
    ringkas: "Atur tata tertib dan kelola pelanggaran, sanksi, dan surat.",
    menu: [
      ["Tata tertib", "Ubah poin, aktif/nonaktif jenis pelanggaran, dan izin pencatatan wali kelas."],
      ["Rekap poin dan Pelanggaran siswa", "Pantau dan catat pelanggaran seluruh siswa."],
      ["Sanksi dan keberatan", "Tinjau sanksi dan keberatan."],
      ["Surat peringatan dan panggilan", "Terbitkan surat."],
      ["Pengaturan surat", "Isi kop dan data penandatangan surat."],
      ["Peringatan dini", "Siswa yang mendekati ambang sanksi."],
      ["Laporan layanan BK", "Rekap layanan."],
    ],
    langkah: [
      "Ubah tata tertib di awal tahun ajaran, bukan di tengah semester.",
      "Pastikan Pengaturan surat terisi sebelum menerbitkan surat pertama.",
    ],
  },
  kepsek: {
    judul: "Panduan kepala sekolah",
    ringkas: "Lihat ringkasan layanan BK sekolah.",
    menu: [
      ["Laporan layanan BK", "Rekap layanan, pelanggaran, dan tindak lanjut."],
      ["Kontak WhatsApp", "Kontak untuk menghubungi pihak terkait."],
    ],
    langkah: ["Buka Laporan layanan BK untuk melihat ringkasan periode berjalan."],
  },
  admin: {
    judul: "Panduan admin",
    ringkas: "Kelola akun, peran, dan sinkronisasi data dari Data Induk.",
    menu: [
      ["Sinkron data induk", "Tarik data siswa dan guru dari Data Induk."],
      ["Persetujuan akun guru", "Setujui guru yang sudah masuk dengan akun Data Induk dan menunggu persetujuan."],
      ["Akun siswa", "Lihat laporan kelengkapan, buat akun siswa, dan unduh CSV kata sandi awal per rombel untuk wali kelas."],
      ["Kehadiran", "Atur awal tahun ajaran dan semester, lalu impor presensi dari CSV agar kartu kehadiran siswa terisi (Semester ini dan T.A. ini)."],
      ["Pengaturan peran", "Atur peran tiap pengguna."],
      ["Penugasan guru BK", "Tentukan guru BK dan siswa binaannya."],
      ["Pengaturan surat", "Kop dan data penandatangan surat."],
      ["Laporan layanan BK", "Rekap layanan."],
    ],
    langkah: [
      "Sinkronkan data induk lebih dulu, baru buat akun siswa.",
      "Cek laporan kelengkapan (NISN kosong atau ganda) sebelum membuat akun.",
      "Bagikan CSV kata sandi awal lewat wali kelas. Siswa wajib menggantinya dalam 31 hari.",
    ],
  },
};

export { UMUM_AKUN };
