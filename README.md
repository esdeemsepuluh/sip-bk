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
