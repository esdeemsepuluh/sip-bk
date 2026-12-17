import type { Mode, MenuItem } from "./peran";

// Isi halaman Panduan. Panduan yang tampil mengikuti peran yang SEDANG AKTIF:
// hanya modul yang ada di menu peran itu yang dijelaskan, urutannya sama dengan menu.
export type Bagian = { href: string; judul: string; ringkas: string; langkah: string[]; catatan?: string };

export const PENGANTAR: Record<Mode, string> = {
  siswa: "SIP-BK adalah tempat kamu bercerita kepada guru BK secara tertulis, melihat poin tata tertibmu, dan mengisi angket kenali diri. Isi percakapanmu hanya dibaca guru BK yang bertugas.",
  guru: "Sebagai guru (wali kelas dan/atau guru wali), Anda dapat mencatat pelanggaran ringan, memantau poin siswa asuh, merujuk siswa ke guru BK, dan membaca ringkasan yang dibagikan guru BK.",
  guru_bk: "Sebagai guru BK, Anda menanggapi konsultasi siswa, mencatat layanan, menindaklanjuti rujukan, memantau peringatan dini, dan menyusun laporan layanan. Anda hanya melihat siswa pada rombel yang ditugaskan kepada Anda (kasus prioritas merah terlihat semua guru BK).",
  kesiswaan: "Sebagai kesiswaan, Anda mengelola tata tertib dan poin, memantau pelanggaran dan sanksi, menerbitkan surat, serta meninjau keberatan siswa. Isi konseling tidak terlihat oleh peran ini.",
  kepsek: "Sebagai kepala sekolah, Anda melihat laporan layanan BK dalam bentuk angka ringkas tanpa nama siswa dan tanpa isi konsultasi.",
  admin: "Sebagai admin, Anda menjaga data dan akses: sinkron Data Induk, persetujuan akun guru, akun siswa, peran, dan penugasan guru BK. Admin tidak membaca isi konsultasi siswa.",
};

export function umum(mode: Mode): Bagian[] {
  const siswa = mode === "siswa";
  const p = siswa ? "kamu" : "Anda";
  return [
    { href: "/login", judul: "Masuk dan kata sandi", ringkas: "Cara masuk, melihat kata sandi yang diketik, dan menggantinya.", langkah: [
      `Di halaman masuk, ketik kata sandi lalu tekan ikon mata di ujung kolom untuk melihat apa yang ${p} ketik. Tekan lagi untuk menyembunyikannya.`,
      ...(siswa
        ? [
          "Masuk dengan NISN dan kata sandi. Akun yang sama dipakai di SIMGUWA dan SIMEKS.",
          "Saat pertama kali masuk dengan kata sandi awal dari wali kelas, kamu akan diminta membuat kata sandi baru (minimal 8 karakter, campuran huruf dan angka). Di halaman itu juga ada ikon mata.",
          "Lupa kata sandi? Minta wali kelas atau admin mengeluarkan kata sandi acak yang baru.",
        ]
        : [
          "Guru dan staf masuk dengan email Data Induk. Kata sandinya sama dengan aplikasi Data Induk.",
          "Akun guru baru perlu disetujui admin lebih dulu. Selama belum disetujui, halaman yang tampil adalah \"menunggu\".",
        ]),
    ] },
    { href: "/notifikasi", judul: "Lonceng, peran, dan keluar", ringkas: "Pemberitahuan, berganti peran, dan mengakhiri sesi.", langkah: [
      "Ikon lonceng di bilah atas menampilkan pemberitahuan yang belum dibaca. Buka untuk melihat daftarnya.",
      `Bila akun ${p} punya lebih dari satu peran, buka kartu nama di bagian bawah menu, lalu pilih peran pada \"Berperan sebagai\". Menu dan panduan ini ikut berganti.`,
      `Pilih Keluar di kartu yang sama bila selesai, terutama di perangkat bersama.`,
    ] },
  ];
}

const T = (b: Bagian) => b;

// Fungsi menerima mode aktif agar teks bisa menyesuaikan (mis. kamu/Anda, wali kelas/kesiswaan).
export const PANDUAN_MODUL: Record<string, (m: Mode) => Bagian> = {
  "/konsultasi": () => T({ href: "/konsultasi", judul: "Konsultasi saya", ringkas: "Bercerita kepada guru BK secara tertulis, tanpa harus datang dulu.", langkah: [
    "Buka Konsultasi saya, lalu tekan Mulai konsultasi baru.",
    "Pilih topik yang paling dekat dengan yang kamu alami, lalu baca langkah kecil yang disarankan.",
    "Tentukan seberapa mendesak, tulis ceritamu dengan caramu sendiri (minimal 10 karakter), centang pernyataan batas kerahasiaan, lalu Kirim ke guru BK.",
    "Pantau statusnya di daftar. Bila statusnya menunggu kamu, buka percakapan dan balas guru BK. Bila perlu bertemu, jadwalnya akan muncul di layarmu.",
  ], catatan: "Hanya guru BK yang bertugas yang membaca ceritamu. Guru BK tidak selalu membalas saat itu juga. Bila kamu merasa tidak aman atau ingin menyakiti dirimu sekarang, jangan menunggu balasan: temui guru atau orang dewasa yang kamu percaya, atau hubungi kontak pada Panel bantuan di halaman Konsultasi." }),

  "/poin-saya": () => T({ href: "/poin-saya", judul: "Poin dan tata tertib", ringkas: "Melihat poinmu, tahap sanksi, dan mengajukan keberatan.", langkah: [
    "Halaman ini menampilkan total poin tahun ajaran aktif dan ambang berikutnya.",
    "Riwayat pelanggaran memuat tanggal, jenis, poin, dan statusnya.",
    "Bila ada catatan yang menurutmu keliru, pilih Ajukan keberatan pada baris itu, tulis alasannya (minimal 5 karakter), lalu Kirim. Kesiswaan akan meninjaunya dan statusnya berubah menjadi \"Keberatan ditinjau\".",
  ], catatan: "Poin diputihkan tiap tahun ajaran, kecuali pelanggaran berat tertentu." }),

  "/asesmen": () => T({ href: "/asesmen", judul: "Asesmen saya", ringkas: "Angket singkat untuk mengenal diri.", langkah: [
    "Angket yang ditugaskan guru BK muncul di bagian Perlu diisi, lengkap dengan batas tanggalnya. Kamu juga mendapat pemberitahuan di lonceng.",
    "Buka judulnya, jawab semua pertanyaan, lalu kirim.",
    "Angket yang sudah kamu isi tercatat di bagian Sudah kuisi dan hasilnya bisa dibuka kembali.",
  ], catatan: "Ini bukan ujian dan tidak ada jawaban benar atau salah. Hasilnya rahasia dan hanya dilihat guru BK." }),

  "/tata-tertib": (m) => (m === "kesiswaan" || m === "admin") ? T({ href: "/tata-tertib", judul: "Tata tertib", ringkas: "Mengelola jenis pelanggaran, poin, dan tahun ajaran aktif.", langkah: [
    "Bagian Tahap sanksi dan Jenis pelanggaran dan poin menampilkan sumber aturan sekolah.",
    "Ubah poin, status aktif, atau izin \"wali kelas boleh mencatat\" pada tabel, lalu simpan.",
    "Gunakan Tambah jenis pelanggaran bila ada jenis baru.",
    "Mengganti Tahun ajaran aktif berarti pemutihan poin. Centang pernyataan paham, lalu lakukan sekali saja saat tahun ajaran baru dimulai.",
  ], catatan: "Perubahan poin hanya berlaku untuk pencatatan berikutnya. Pelanggaran yang sudah tercatat tidak berubah." })
  : T({ href: "/tata-tertib", judul: "Daftar tata tertib", ringkas: "Membaca jenis pelanggaran, poin, dan tahap sanksi.", langkah: [
    "Buka halaman ini untuk melihat tahap sanksi dan daftar jenis pelanggaran beserta poinnya.",
    "Kolom Catatan menandai pelanggaran yang langsung masuk tahap terakhir atau tidak diputihkan.",
  ], catatan: m === "siswa" ? "Daftar ini hanya untuk dibaca. Poin diputihkan tiap tahun ajaran, kecuali yang bertanda tidak diputihkan." : "Daftar ini hanya untuk dibaca. Perubahan dilakukan oleh kesiswaan atau admin." }),

  "/antrean": () => T({ href: "/antrean", judul: "Antrean konsultasi", ringkas: "Menanggapi percakapan siswa, menentukan keputusan layanan, dan mencatatnya.", langkah: [
    "Pilih tab Perlu ditanggapi, Menunggu siswa, atau Selesai. Kasus MERAH selalu di atas dan terlihat semua guru BK. Kasus lain hanya dari rombel Anda.",
    "Tekan Buka, baca seluruh percakapan, lalu tulis Balasan untuk siswa.",
    "Pada Keputusan layanan pilih lanjut daring, sarankan tatap muka (isi tanggal, jam, tempat), atau selesai daring. Simpan, atau Simpan dan tandai selesai.",
    "Gunakan Tingkat prioritas untuk menaikkan kasus menjadi merah atau menurunkannya setelah Anda menilai kasus itu.",
    "Isi Catatan layanan (identifikasi, tindakan, tindak lanjut, dan catatan rahasia). Catatan ini tampil juga di Jurnal layanan.",
    "Bila perlu, Bagikan ringkasan kepada guru wali atau wali kelas siswa: tulis ringkasan dan saran tanpa kutipan curhat, lalu centang dua pernyataan konfirmasi.",
  ], catatan: "Setiap pembukaan percakapan siswa tercatat di audit log. Banner merah di atas halaman muncul bila ada kasus prioritas yang menunggu balasan." }),

  "/pelanggaran": (m) => m === "guru" ? T({ href: "/pelanggaran", judul: "Catat pelanggaran", ringkas: "Mencatat pelanggaran ringan siswa di rombel wali kelas Anda.", langkah: [
    "Pilih rombel, lalu centang siswa yang melakukan pelanggaran yang sama.",
    "Pilih jenis pelanggaran. Wali kelas hanya dapat memilih jenis yang diizinkan (ringan).",
    "Isi tanggal (tidak boleh melewati hari ini), lalu simpan. Poin diambil otomatis dari tata tertib.",
    "Bila siswa mencapai ambang poin, sistem menampilkan pesan \"Perlu tindak lanjut\" dan mencatat tahap sanksinya sendiri.",
  ], catatan: "Pelanggaran berat diteruskan ke guru BK atau kesiswaan. Riwayat 30 pencatatan terakhir ada di bagian bawah halaman." })
  : T({ href: "/pelanggaran", judul: "Pelanggaran siswa", ringkas: "Mencatat pelanggaran siswa dengan poin otomatis.", langkah: [
    "Pilih rombel (kesiswaan dan admin dapat memilih semua rombel; guru BK sesuai penugasan), lalu centang siswa yang melakukan pelanggaran yang sama.",
    "Pilih jenis pelanggaran dan tanggal kejadian (tidak boleh melewati hari ini), lalu simpan.",
    "Poin dihitung otomatis dari tata tertib. Bila siswa mencapai ambang, pesan \"Perlu tindak lanjut\" muncul dan tahap sanksi tercatat otomatis.",
    "Cek hasilnya pada daftar 30 pencatatan terakhir.",
  ] }),

  "/sanksi": () => T({ href: "/sanksi", judul: "Sanksi dan keberatan", ringkas: "Menindaklanjuti sanksi yang tercatat dan memutus keberatan siswa.", langkah: [
    "Daftar Menunggu tindak lanjut berisi siswa yang mencapai ambang poin. Sistem hanya mencatat, pelaksanaannya oleh manusia.",
    "Setelah tindakan berjalan, isi Catatan tindak lanjut lalu tekan Mulai diproses atau Tandai selesai.",
    "Tekan Buat surat untuk membuat surat peringatan (SP) dari data siswa tersebut.",
    "Pada Keberatan siswa, baca alasan siswa, isi Dasar putusan, lalu pilih Pertahankan atau Batalkan pelanggaran.",
  ], catatan: "Tahap berat memerlukan keputusan akhir kepala sekolah bersama kesiswaan dan guru BK." }),

  "/rekap-poin": (m) => T({ href: "/rekap-poin", judul: "Rekap poin", ringkas: "Melihat poin dan tahap sanksi siswa.", langkah: [
    "Pilih rombel (bila ada beberapa) lalu tekan Tampilkan.",
    "Daftar diurutkan dari poin tertinggi dan memuat tahap sanksi tertinggi tiap siswa pada tahun ajaran aktif.",
  ], catatan: "Hanya poin dan tahap sanksi yang tampil, bukan isi konseling. Cakupan rombel mengikuti kewenangan Anda." }),

  "/surat": () => T({ href: "/surat", judul: "Surat peringatan dan panggilan", ringkas: "Menerbitkan dan mencetak surat.", langkah: [
    "Surat pemanggilan orang tua: pilih rombel dan siswa, isi tanggal, jam, tempat, siapa yang ditemui, dan alasan, lalu terbitkan.",
    "Surat peringatan (SP I-III): buat dari halaman Sanksi dan keberatan lewat tombol Buat surat.",
    "Isi surat disusun otomatis dari data poin dan pelanggaran. Nomor surat dan kode verifikasi dibuat otomatis.",
    "Cetak atau simpan sebagai PDF. Surat yang keliru dapat dibatalkan dari halaman surat itu.",
  ], catatan: "Kop dan penandatangan mengikuti Pengaturan surat." }),

  "/siswa-binaan": () => T({ href: "/siswa-binaan", judul: "Siswa binaan", ringkas: "Modul ini belum tersedia.", langkah: ["Modul ini dijadwalkan pada tahap pengerjaan berikutnya dan belum dapat dipakai."] }),

  "/catatan-bk": () => T({ href: "/catatan-bk", judul: "Jurnal layanan", ringkas: "Mencatat layanan tatap muka, kelompok, klasikal, dan orang tua.", langkah: [
    "Buka Catat layanan baru, pilih rombel dan centang siswa yang dilayani. Untuk layanan kelompok atau klasikal, centang semua yang hadir: satu catatan dibuat untuk tiap siswa.",
    "Isi tanggal, durasi (menit), jenis layanan, dan uraian lalu simpan.",
    "Pilih Bulan untuk melihat rekap: jumlah layanan, siswa, dan menit. Tekan Unduh CSV bila perlu.",
    "Layanan daring dari konsultasi ikut tercatat di sini bila Anda menulis Catatan layanan pada percakapan.",
  ], catatan: "Catatan bersifat rahasia dan hanya terlihat guru BK pada rombel penugasannya. Bila daftar rombel kosong, minta admin mengisi Penugasan guru BK." }),

  "/rujukan": () => T({ href: "/rujukan", judul: "Rujukan masuk", ringkas: "Menindaklanjuti rujukan dari guru wali dan wali kelas.", langkah: [
    "Rujukan darurat terlihat semua guru BK dan tampil paling atas.",
    "Baca pengamatan dan alasan merujuk, lalu ubah status menjadi Diterima, Sedang ditangani, atau Selesai.",
    "Tanggapan untuk pengirim wajib diisi saat menekan Selesai. Pengirim mendapat pemberitahuan otomatis.",
  ] }),

  "/laporan-bk": () => T({ href: "/laporan-bk", judul: "Laporan layanan BK", ringkas: "Angka ringkas layanan untuk laporan program BK.", langkah: [
    "Pilih periode lewat tombol cepat (bulan ini, bulan lalu, semester) atau isi tanggal Dari dan Sampai, lalu Tampilkan.",
    "Laporan memuat jumlah konsultasi, layanan, rujukan, dan pelanggaran tanpa nama siswa dan tanpa isi konsultasi.",
    "Tekan tombol cetak untuk mencetak atau menyimpannya sebagai PDF.",
  ] }),

  "/laporan": () => T({ href: "/laporan", judul: "Laporan layanan BK", ringkas: "Angka ringkas layanan untuk pimpinan dan pelaporan.", langkah: [
    "Pilih periode lewat tombol cepat (bulan ini, bulan lalu, semester) atau isi tanggal Dari dan Sampai, lalu Tampilkan.",
    "Laporan memuat jumlah konsultasi, layanan, rujukan, dan pelanggaran tanpa nama siswa dan tanpa isi konsultasi.",
    "Tekan tombol cetak untuk mencetak atau menyimpannya sebagai PDF. Kop mengikuti Pengaturan surat.",
  ] }),

  "/asesmen-bk": () => T({ href: "/asesmen-bk", judul: "Asesmen siswa", ringkas: "Menugaskan angket kepada rombel dan melihat hasilnya.", langkah: [
    "Pada Tugaskan asesmen, pilih instrumen, centang rombel, tentukan tanggal Mulai dan Sampai, lalu tugaskan. Siswa mendapat pemberitahuan di lonceng.",
    "Pantau di daftar Penugasan, lalu buka hasilnya setelah siswa mengisi.",
  ], catatan: "Hasil bersifat rahasia (hanya guru BK) dan dipakai sebagai bahan percakapan, bukan diagnosis atau label." }),

  "/peringatan-dini": () => T({ href: "/peringatan-dini", judul: "Peringatan dini", ringkas: "Daftar siswa yang sebaiknya dijangkau lebih dulu.", langkah: [
    "Daftar diurutkan dari indikasi tertinggi. Filter dengan Rombel, atau centang tampilkan indikasi ringan.",
    "Baca alasan indikasinya, lalu dekati siswa dengan hangat, bukan menghukum.",
    "Setelah dijangkau, isi catatan singkat (opsional) dan tekan Sudah dijangkau. Siswa disembunyikan 14 hari dari daftar.",
  ], catatan: "Ini hanya indikasi dari data yang tercatat di SIP-BK, bukan penilaian atau label terhadap siswa. Data konsultasi hanya terlihat guru BK." }),

  "/kontak-wa": (m) => T({ href: "/kontak-wa", judul: "Kontak WhatsApp", ringkas: "Mengisi nomor agar rekan dapat berkoordinasi lewat WhatsApp.", langkah: [
    "Isi Nomor WhatsApp saya (contoh 081234567890) lalu simpan.",
    "Rekan guru dapat mengirim pesan koordinasi kepada Anda dari SIP-BK. Tombol WhatsApp membuka aplikasi dengan draf pesan, dan Anda yang menekan kirim.",
    ...(m === "admin" ? ["Sebagai admin, Anda juga melihat daftar nomor guru dan dapat melengkapinya."] : []),
  ], catatan: "Nomor hanya terlihat staf sekolah, tidak oleh siswa. Draf pesan tidak memuat isi konsultasi." }),

  "/rujukan-kirim": () => T({ href: "/rujukan-kirim", judul: "Rujuk ke guru BK", ringkas: "Meminta pendampingan guru BK untuk seorang siswa.", langkah: [
    "Pilih siswa, centang hal yang Anda amati, dan pilih tingkat mendesak: biasa, segera, atau darurat.",
    "Tulis pengamatan dan alasan merujuk secukupnya, tanpa hal pribadi yang tidak perlu, lalu kirim.",
    "Pantau status dan tanggapan guru BK di bagian Rujukan saya.",
  ], catatan: "Bila ada bahaya langsung bagi keselamatan siswa, segera hubungi guru BK atau pihak berwenang. Jangan hanya mengandalkan rujukan ini." }),

  "/ringkasan": () => T({ href: "/ringkasan", judul: "Ringkasan dari guru BK", ringkas: "Membaca ringkasan yang dibagikan untuk mendampingi siswa.", langkah: [
    "Buka halaman ini untuk membaca ringkasan masalah dan saran tindak lanjut dari guru BK.",
    "Gunakan saran itu untuk mendampingi siswa dengan tepat.",
  ], catatan: "Isinya rahasia. Jangan dibagikan kepada pihak lain dan jangan diteruskan lewat WhatsApp atau media lain." }),

  "/pengaturan-surat": () => T({ href: "/pengaturan-surat", judul: "Pengaturan surat", ringkas: "Kop, penandatangan, dan penomoran surat.", langkah: [
    "Unggah gambar kop (PNG atau JPEG, maksimal 2 MB, melebar, disarankan lebar 1600 px atau lebih) yang memuat logo dan garis pembatas.",
    "Isi data penandatangan dan sekolah, lalu atur format nomor surat dan tempat pertemuan bawaan.",
    "Kop teks cadangan dipakai hanya bila gambar kop belum diunggah.",
  ], catatan: "Perubahan berlaku untuk surat berikutnya. Surat yang sudah terbit tidak berubah." }),

  "/sinkron": () => T({ href: "/sinkron", judul: "Sinkron data induk", ringkas: "Menarik siswa, guru, rombel, guru wali, dan wali kelas dari Data Induk.", langkah: [
    "Tekan Buat pratinjau sinkron. Belum ada yang berubah pada tahap ini.",
    "Periksa ringkasan perubahan. Untuk siswa yang sudah tidak ada di Data Induk, pilih nonaktifkan (disarankan, riwayat tetap tersimpan) atau hapus (hanya berhasil bila tanpa riwayat).",
    "Tekan Terapkan sinkron untuk menjalankan perubahan.",
  ] }),

  "/akun-guru": () => T({ href: "/akun-guru", judul: "Persetujuan akun guru", ringkas: "Menyetujui guru yang masuk lewat Data Induk.", langkah: [
    "Guru yang masuk lewat Data Induk muncul di Menunggu / ditolak.",
    "Pada baris itu, pilih data guru yang emailnya cocok, lalu tekan Setujui. Tekan Tolak bila tidak dikenali.",
    "Akun yang sudah disetujui tercantum di Sudah disetujui.",
  ], catatan: "Cocokkan dengan teliti: persetujuan membuka data siswa sesuai perannya." }),

  "/akun-siswa": () => T({ href: "/akun-siswa", judul: "Akun siswa", ringkas: "Membuat akun login siswa (satu akun untuk SIP-BK, SIMGUWA, dan SIMEKS).", langkah: [
    "Lihat Laporan kelengkapan untuk mengetahui siswa yang belum punya akun.",
    "Pada Buat akun, jalankan proses. Bila belum selesai dalam sekali proses, tekan lagi sampai sisanya 0.",
    "Unduh CSV per rombel (berisi kata sandi awal acak) dan bagikan lewat wali kelas. Jangan menutup halaman sebelum CSV diunduh.",
    "Gunakan bagian akun lama atau sandi awal kedaluwarsa untuk mengeluarkan ulang kata sandi acak.",
    "Siswa lupa kata sandi: pakai Siswa lupa kata sandi untuk mengganti dengan kata sandi acak baru (berlaku di tiga aplikasi, tercatat di audit log).",
  ], catatan: "Username siswa adalah NISN. Siswa wajib mengganti kata sandi awal saat masuk pertama." }),

  "/peran": () => T({ href: "/peran", judul: "Pengaturan peran", ringkas: "Memberi peran manual: guru BK, kesiswaan, kepala sekolah, dan admin.", langkah: [
    "Pada Tambah peran, pilih guru (yang akunnya sudah disetujui) dan perannya, lalu tekan Tambah.",
    "Untuk menarik peran, tekan Cabut pada daftar Peran manual saat ini.",
  ], catatan: "Peran guru wali dan wali kelas terisi otomatis dari sinkron. Peran guru BK membuka catatan konseling, jadi berikan seperlunya. Perubahan tercatat di audit log." }),

  "/penugasan-bk": () => T({ href: "/penugasan-bk", judul: "Penugasan guru BK", ringkas: "Membagi rombel kepada guru BK.", langkah: [
    "Lihat Beban kerja dan rombel yang belum punya guru BK (ditandai merah).",
    "Pada Guru BK per rombel, pilih guru BK untuk tiap rombel lalu tekan Simpan penugasan.",
    "Gunakan Guru BK pengganti sementara untuk cuti: pilih pengganti, isi tanggal sampai, lalu Tambah. Hapus bila sudah tidak diperlukan.",
  ], catatan: "Tiap guru BK hanya melihat siswa, konsultasi, dan catatan pada rombel penugasannya. Konsultasi siswa otomatis masuk ke guru BK rombelnya." }),
};

export function susunPanduan(mode: Mode, menu: MenuItem[]): Bagian[] {
  return menu
    .filter((m) => m.href !== "/panduan")
    .map((m) => PANDUAN_MODUL[m.href]?.(mode))
    .filter((b): b is Bagian => !!b);
}
