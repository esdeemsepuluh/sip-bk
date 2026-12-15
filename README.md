# SIP-BK: Sistem Informasi & Pelayanan Bimbingan Konseling, SMKN 10 Semarang

1. `npm install`
2. Salin `.env.example` ke `.env.local`, isi kunci project BK dan project Master (anon key saja untuk master).
3. Jalankan file SQL tahap 1, 1B, 1C di project BK. Di Supabase BK: Settings > API > Exposed schemas, tambahkan `bk`.
4. `npm run dev`, buka http://localhost:3000
5. Admin pertama: login sebagai guru (akun Data Induk Anda), lalu di SQL Editor jalankan
   `insert into bk.peran_pengguna (user_id, school_id, peran, nama) values ('<id akun BK Anda>', 1, 'admin', 'Nama');`
   (id ada di Authentication > Users project BK; muncul setelah login pertama).

Catatan keamanan: SUPABASE_SERVICE_ROLE_KEY hanya di server (Vercel env), jangan dibagikan atau dipakai di komponen klien.

## Tahap 1D: menu Sinkron data induk (admin)
- Jalankan `bk_tahap1d_sinkron.sql` (setelah 1, 1B, 1C).
- Isi `MASTER_SUPABASE_SERVICE_KEY` (kunci service role project MASTER, hanya server) di `.env.local` / Vercel.
- Menu: Sinkron data induk > Buat pratinjau > pilih tindakan untuk data hilang > Terapkan.
- Pembuatan akun siswa BELUM ada (tahap 1D-b).

Catatan schema master: tabel Data Induk ada di schema `master`. Di project MASTER, Settings > API > Exposed schemas
harus memuat `master`, dan role `service_role` harus punya akses:
  grant usage on schema master to service_role;
  grant select on all tables in schema master to service_role;

## Tahap 1E: halaman admin
- Persetujuan akun guru (/akun-guru): cocokkan akun login dengan data guru, setujui/tolak/cabut.
- Pengaturan peran (/peran): guru BK, kesiswaan, kepala sekolah, admin (manual). Admin terakhir tidak bisa dicabut.
- Penugasan guru BK (/penugasan-bk): guru BK per rombel + pengganti sementara + ringkasan beban kerja.
Urutan pemakaian: Sinkron data > Persetujuan akun guru > Pengaturan peran (beri peran Guru BK) > Penugasan guru BK.

## Ganti peran (v0.4)
Pengguna dengan lebih dari satu peran melihat tombol "Berperan sebagai" di menu samping. Mode: Siswa, Guru (wali kelas + guru wali), Guru BK, Kesiswaan, Kepala sekolah, Admin.
Mode awal = peran harian (Admin tidak pernah jadi mode awal). Pilihan disimpan di cookie 30 hari dan selalu divalidasi ke peran asli.
Catatan: mode hanya mengatur tampilan menu. Hak akses data tetap ditentukan peran asli oleh RLS di database.

## Tahap 1D-b: akun siswa (v0.5)
- Menu admin "Akun siswa": buat akun bertahap (tekan berulang sampai sisa 0), kata sandi awal = tanggal lahir HHBBTTTT, acak bila tanggal lahir kosong (tampil sekali + unduh CSV).
- Wajib ganti kata sandi saat login pertama (penanda di app_metadata).
- Reset kata sandi siswa (lupa) dari menu yang sama, tercatat di audit log.
- Sinkron: siswa yang dinonaktifkan diblokir login-nya; bila aktif kembali, blokir dibuka.
- Pastikan SISWA_EMAIL_DOMAIN diisi; jika Supabase menolak domain, ganti domainnya.

## Tahap 2b: pelanggaran, poin, sanksi (v0.6)
Jalankan SQL: bk_tahap2_tata_tertib.sql lalu bk_tahap2b_wali_kelas.sql.
- /pelanggaran: pilih rombel, centang beberapa siswa, pilih jenis, catat. Wali kelas hanya jenis ringan (poin <= 15) di rombelnya; guru BK di rombel penugasannya; kesiswaan/admin semua.
- /poin-saya (siswa): total poin, ambang berikutnya, riwayat, ajukan keberatan.
- /sanksi (kesiswaan, guru BK, admin): tindak lanjut tahap sanksi + putusan keberatan. Tahap terakhir wajib catatan keputusan manusia.

## Tahap 2c (v0.7)
Tanpa SQL baru.
- /tata-tertib: semua peran membaca; kesiswaan/admin mengubah poin, "wali kelas boleh mencatat", aktif/nonaktif, menambah jenis (poin 1-149), dan mengganti tahun ajaran aktif (pemutihan, dengan konfirmasi). Perubahan tercatat di audit log.
- /rekap-poin: wali kelas, guru BK, kesiswaan/admin per rombel; guru wali untuk siswa asuh.

## Tahap 2d: surat peringatan dan pemanggilan orang tua (v0.8)
Jalankan SQL: bk_tahap2d_surat.sql (setelah 2b). Lalu `npm install` (menambah paket qrcode).
- /surat: daftar surat; /surat/baru: surat pemanggilan orang tua; SP I-III dibuat dari tombol "Buat surat" di /sanksi.
- Cetak: tombol "Cetak / simpan sebagai PDF" (ukuran F4/Legal). Logo kop opsional: public/kop/logo-kiri.png dan logo-kanan.png.
- Nomor surat otomatis per tahun, kode verifikasi + QR, halaman publik /verifikasi/<kode> (tanpa data siswa).
- Kop, penandatangan, format nomor: tabel bk.pengaturan_surat (nilai awal dari dokumen tata tertib; periksa dan sesuaikan, mis. kode_arsip).
- Opsional: NEXT_PUBLIC_APP_URL = alamat aplikasi (untuk URL di QR).

## Tahap 2e dan penamaan (v0.9)
Aplikasi bernama SIP-BK (Sistem Informasi & Pelayanan Bimbingan Konseling).
- Urutan SQL: tahap1, 1b, 1c, 1d, perbaikan_tingkat, perbaikan_login, tahap2_tata_tertib, tahap2b, tahap2d, tahap2e. Cek dengan bk_cek_status.sql.
- /pengaturan-surat (admin, kesiswaan): unggah gambar kop (PNG/JPEG maks 2 MB, disimpan di database), data penandatangan, format nomor, kop teks cadangan.

## Tahap 3a: konsultasi daring sisi siswa (v0.10)
Jalankan SQL: bk_tahap3a_konsultasi.sql (setelah 2e). Cek dengan bk_cek_status.sql.
- Siswa: /konsultasi (daftar), /konsultasi/baru (pilih topik, tips mandiri, urgensi, cerita, pernyataan batas kerahasiaan), /konsultasi/<id> (percakapan).
- Jalur merah otomatis bila urgensi Darurat atau ada kata berisiko (tabel bk.kata_risiko, bisa diedit). Siswa langsung melihat panel bantuan darurat.
- Kontak bantuan, jam layanan, dan nomor guru BK piket: tabel bk.pengaturan_layanan (isi kontak_sekolah).
- Kasus merah dapat dilihat semua guru BK (pengecualian keselamatan). Sisi guru BK (antrean, balas, keputusan) = Tahap 3b.

## Tahap 3b: konsultasi daring sisi guru BK (v0.11)
Tanpa SQL baru (memakai bk_tahap3a_konsultasi.sql).
- /antrean: kasus merah selalu di atas, tab Perlu ditanggapi / Menunggu siswa / Selesai, lama menunggu.
- /antrean/<id>: baca dan balas, keputusan layanan (lanjut daring, tatap muka + jadwal, selesai daring), ubah prioritas, catatan layanan rahasia (Level 3).
- Banner merah di semua halaman bila ada kasus prioritas menunggu balasan.
- Setiap pembukaan percakapan siswa tercatat di audit log.

## Tahap 3c: notifikasi dan WhatsApp semi manual (v0.12)
Jalankan SQL: bk_tahap3c_notifikasi.sql (setelah 3a). Cek dengan bk_cek_status.sql (19 butir).
- Lonceng di bagian atas dengan titik merah (jumlah belum dibaca, diperbarui tiap 60 detik) -> /notifikasi.
- Peristiwa: kasus merah (semua guru BK), pesan siswa (guru BK rombel), balasan guru BK (siswa), siswa mencapai tahap sanksi (kesiswaan, wali kelas, guru BK).
- Tombol "Kirim lewat WhatsApp": membuka WhatsApp Web/aplikasi dengan draf pesan ke rekan terkait; pengguna sendiri yang menekan kirim. Draf tidak memuat isi konsultasi.
- /kontak-wa: tiap staf mengisi nomor WA sendiri; admin dapat mengisi untuk guru lain. Nomor tidak terlihat siswa.

## Tahap 4a: rujukan dan ringkasan Level 2 (v0.13)
Jalankan SQL: bk_tahap4_rujukan.sql (setelah 3c). Cek dengan bk_cek_status.sql (22 butir).
- /rujukan-kirim (guru wali, wali kelas): kirim rujukan (kategori, urgensi, alasan), riwayat status dan tanggapan; tombol WhatsApp ke guru BK rombel (draf tanpa isi rujukan).
- /rujukan (guru BK): rujukan masuk, darurat di atas dan terlihat semua guru BK; status diterima/ditangani/selesai + tanggapan; pengirim diberi notifikasi.
- Bagikan ringkasan Level 2 dari halaman percakapan guru BK (/antrean/<id>) ke guru wali/wali kelas siswa; /ringkasan untuk penerima. Wajib centang "tanpa kutipan curhat"; ada penanda siswa sudah diberi tahu.
- Jurnal layanan BK (/catatan-bk) dan laporan = tahap berikutnya (kolom jurnal sudah disiapkan di SQL).

## Tahap 4b: jurnal layanan BK (v0.14)
Tanpa SQL baru (memakai kolom dari bk_tahap4_rujukan.sql).
- /catatan-bk (guru BK): catat layanan tatap muka/kelompok/klasikal/orang tua/kunjungan rumah/konferensi kasus (pilih rombel penugasan, centang siswa, satu catatan per siswa), rekap bulanan (jumlah layanan, siswa, menit, per jenis), cetak, dan unduh CSV tanpa catatan rahasia.
- Catatan layanan dari percakapan daring (halaman /antrean/<id>) tampil di jurnal yang sama, bertanda "daring".
- Catatan tidak dapat diubah atau dihapus; koreksi ditulis sebagai catatan baru.

## Tahap 5a: peringatan dini dan laporan (v0.15)
Jalankan SQL: bk_tahap5a_dini_laporan.sql (setelah Tahap 4). Cek dengan bk_cek_status.sql (25 butir).
- /peringatan-dini (guru BK, wali kelas, guru wali, kesiswaan): siswa yang sebaiknya dijangkau lebih dulu berdasarkan poin, lonjakan pelanggaran, tidak masuk tanpa keterangan, terlambat, konsultasi berulang, kasus merah, rujukan terbuka. Tiap peran hanya menghitung data yang boleh dilihatnya (konsultasi hanya terlihat guru BK). Tombol "Sudah dijangkau" menyembunyikan siswa 14 hari.
- /laporan-bk (guru BK) dan /laporan (kepsek, kesiswaan, admin): rekap angka untuk periode pilihan (bulan, semester, atau rentang tanggal), dapat dicetak dengan kop surat. Tanpa nama siswa dan tanpa isi konsultasi. Kesiswaan hanya melihat bagian pelanggaran dan sanksi.
- Ambang peringatan dini ada di src/lib/dini.ts (usulan awal; tinjau bersama tim BK).

## v0.15.1: perbaikan
- Perbaikan galat "A use server file can only export async functions" pada menu Rujuk ke guru BK: konstanta KATEGORI_RUJUKAN dipindah ke src/lib/layanan.ts.
- Fungsi lama() dipindah dari halaman antrean ke src/lib/layanan.ts (ekspor tambahan pada berkas halaman membuat `next build` gagal).
- Mulai versi ini, kode diuji dengan build produksi penuh (next build), bukan hanya pemeriksaan tipe.

## Tahap 5b: asesmen siswa (v0.16)
Jalankan SQL: bk_tahap5b_asesmen.sql (setelah 5a). Cek dengan bk_cek_status.sql (28 butir).
- Tiga instrumen awal ditulis orisinal untuk SIP-BK (bukan tes baku/klinis): Minat Karier (enam tipe minat model Holland, 24 butir), Gaya Belajar (15 butir), Cek Kebutuhan Layanan (20 butir).
- Guru BK (/asesmen-bk): tugaskan instrumen ke rombel penugasannya dengan periode, pantau kemajuan, lihat ringkasan kelas dan hasil per siswa (rahasia, tercatat di audit log).
- Siswa (/asesmen): isi sekali; skor dihitung oleh database; umpan balik langsung (kecenderungan tertinggi, saran, tautan konsultasi untuk kebutuhan yang menonjol).
- Butir bertanda "risiko" (untuk instrumen kustom): jawaban di atas ambang menampilkan panel bantuan, memberi notifikasi ke semua guru BK, dan membuka data siswa itu 14 hari bagi semua guru BK.
- Instrumen baku (AUM, DCM, dll.) hanya ditambahkan bila berlisensi. Skrining kesehatan jiwa klinis tidak disertakan.
- Mulai v0.15.1 kode diuji dengan next build penuh.

## Tahap 6a: kehadiran dan Beranda siswa (v0.17)
Jalankan SQL: bk_tahap6a_kehadiran.sql (setelah 5b). Cek dengan bk_cek_status.sql (30 butir).
- Tabel kehadiran_harian (diisi sinkron dari AJuN, menyusul di Tahap 6b); siswa hanya melihat miliknya, guru sesuai kewenangan.
- Beranda siswa: kartu besar "Poin pelanggaranmu" (warna menurut tingkat, bilah menuju ambang berikutnya), kartu kehadiran 30 hari, dan catatan terakhir.
- Peringatan dini memakai presensi (alpa, terlambat, sakit/izin) bila data tersedia; bila belum, memakai catatan pelanggaran.

## Tampilan baru (v0.18)
- Mobile-first, warna dari lambang sekolah (indigo + emas), font Bricolage Grotesque dan Figtree (next/font/google, butuh internet saat build).
- Sidebar tersembunyi bawaan: buka lewat tombol menu di kiri atas, tutup lewat tombol silang, area gelap, tombol Esc, atau otomatis saat pindah halaman.
- Akun dan peran ada di dasar sidebar (satu baris); ketuk untuk ganti peran atau keluar.
- Logo sekolah: `public/brand/logo-sekolah.png`. Ikon aplikasi: `public/brand/icon-*.png`, `apple-touch-icon.png`, dan `src/app/favicon.ico`. Manifest PWA di `src/app/manifest.ts`.
- `middleware.ts` mengecualikan `/brand/` dan manifest agar logo tampil di halaman masuk.

## Akun siswa satu pintu (v0.19)
Akun login siswa (NISN + kata sandi) disimpan di Supabase Auth **Data Induk** dan dipakai bersama SIP-BK, SIMGUWA, SIMEKS.
- Kata sandi awal acak untuk semua siswa (tanggal lahir tidak dipakai lagi), wajib diganti saat masuk pertama. Batas ganti 31 hari.
- Menu Akun siswa: laporan kelengkapan, buat akun, unduh CSV per rombel, keluarkan ulang sandi akun lama dan yang lewat batas.
- Akun lama (sandi tanggal lahir) yang sudah pernah masuk dipindahkan otomatis ke Data Induk saat masuk berikutnya.
- Syarat: `MASTER_SUPABASE_SERVICE_KEY` terisi, "Confirm email" di Data Induk tetap menyala (akun dibuat sudah terkonfirmasi).
- Opsional di Data Induk (SQL Editor), mempercepat pencarian akun: lihat `docs/id_user_by_email_master.sql`.
