import { halamanAdmin } from "@/lib/peran";
import { bkAdmin } from "@/lib/supabase/admin";
import { ringkasAkunBK } from "@/lib/akun-bk";
import { HARI_BATAS_GANTI } from "@/lib/akun-pusat";
import { PembuatAkun, ResetSandi, Pengeluar, LengkapiKurang, TerbitkanPerKelas } from "./PembuatAkun";
import { pindahkanAkunLama, resetKedaluwarsa, rapikanEmailSiswa } from "./actions";

export const maxDuration = 60;
const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function AkunSiswa() {
  await halamanAdmin();
  const admin = bkAdmin();
  const hitung = async (f: (q: any) => any) =>
    (await f(admin.from("murid").select("id", { count: "exact", head: true }).eq("school_id", S).eq("status", "aktif"))).count ?? 0;
  const [total, punya, tanpaNisn, sisa, daftar, rk] = await Promise.all([
    hitung((q) => q),
    hitung((q) => q.not("user_id", "is", null)),
    hitung((q) => q.or("nisn.is.null,nisn.eq.")),
    hitung((q) => q.is("user_id", null).not("nisn", "is", null)),
    admin.from("murid").select("nisn,nama").eq("school_id", S).eq("status", "aktif").not("nisn", "is", null).limit(5000),
    ringkasAkunBK(),
  ]);
  const hitungNisn = new Map<string, string[]>();
  for (const m of daftar.data ?? []) { const k = String(m.nisn).trim(); if (k) hitungNisn.set(k, [...(hitungNisn.get(k) ?? []), m.nama]); }
  const ganda = [...hitungNisn.entries()].filter(([, v]) => v.length > 1);
  const siap = tanpaNisn === 0 && ganda.length === 0;

  return (
    <>
      <h1>Akun siswa</h1>
      <p>Satu akun untuk SIP-BK, SIMGUWA, dan SIMEKS. Username = <strong>NISN</strong>. Kata sandi disimpan di <strong>Data Induk</strong>. Kata sandi awal <strong>acak untuk semua siswa</strong> (tanpa tanggal lahir) dan wajib diganti saat masuk pertama. Batas mengganti: {HARI_BATAS_GANTI} hari.</p>

      <h2 style={{ marginTop: "1.5rem" }}>Laporan kelengkapan</h2>
      <table className="tabel">
        <tbody>
          <tr><td>Siswa aktif</td><td>{total}</td></tr>
          <tr><td>Punya NISN</td><td>{total - tanpaNisn}</td></tr>
          <tr><td>Tanpa NISN</td><td>{tanpaNisn}</td></tr>
          <tr><td>NISN ganda</td><td>{ganda.length}</td></tr>
          <tr><td>Sudah punya akun</td><td>{punya}</td></tr>
          <tr><td>Belum punya akun (NISN ada)</td><td>{sisa}</td></tr>
          <tr><td>Akun sudah dibuat, belum ganti sandi awal</td><td>{rk.belumGanti}</td></tr>
          <tr><td>…di antaranya lewat {HARI_BATAS_GANTI} hari</td><td>{rk.kedaluwarsa}</td></tr>
          <tr><td>Akun BK dengan domain email berbeda dari pengaturan</td><td>{rk.emailBeda}</td></tr>
          <tr><td>Akun lama (sandi tanggal lahir), belum pernah masuk</td><td>{rk.legacyBelumMasuk}</td></tr>
          <tr><td>Akun lama yang sudah pernah masuk (dipindahkan otomatis saat masuk berikutnya)</td><td>{rk.legacyPernahMasuk}</td></tr>
        </tbody>
      </table>
      {!siap && (
        <div className="galat" role="alert" style={{ marginTop: ".8rem" }}>
          Pembuatan akun dihentikan sampai data lengkap.
          {tanpaNisn > 0 && <> {tanpaNisn} siswa aktif tanpa NISN: lengkapi di Data Induk lalu sinkron ulang.</>}
          {ganda.length > 0 && <> NISN ganda: {ganda.slice(0, 10).map(([k, v]) => `${k} (${v.join(", ")})`).join("; ")}.</>}
        </div>
      )}

      <h2 style={{ marginTop: "2rem" }}>Buat akun</h2>
      <p>Berjalan bertahap. Bila belum selesai dalam satu kali proses, tekan tombol lagi sampai sisanya 0. Setelah itu unduh CSV per rombel dan bagikan lewat wali kelas. Jangan menutup halaman ini sebelum CSV diunduh.</p>
      <PembuatAkun sisaAwal={sisa} siap={siap} />

      {rk.emailBeda > 0 && (
        <>
          <h2 style={{ marginTop: "2rem" }}>Seragamkan email akun</h2>
          <p>{rk.emailBeda} akun BK memakai domain email yang berbeda dari pengaturan saat ini. Tombol ini mengubah email-nya (NISN tetap, kata sandi tidak berubah) dan menghapus akun kosong yang nyasar bila ada. Aman diulang sampai sisanya 0.</p>
          <Pengeluar aksi={rapikanEmailSiswa} sisaAwal={rk.emailBeda} label="Seragamkan email" />
        </>
      )}

      {rk.legacyBelumMasuk > 0 && (
        <>
          <h2 style={{ marginTop: "2rem" }}>Akun lama yang belum pernah dipakai</h2>
          <p>{rk.legacyBelumMasuk} akun dibuat sebelumnya dengan sandi tanggal lahir dan belum pernah dipakai masuk. Keluarkan ulang dengan sandi acak, lalu bagikan CSV-nya.</p>
          <Pengeluar aksi={pindahkanAkunLama} sisaAwal={rk.legacyBelumMasuk} label="Keluarkan ulang sandi acak" />
        </>
      )}

      {rk.kedaluwarsa > 0 && (
        <>
          <h2 style={{ marginTop: "2rem" }}>Sandi awal lewat {HARI_BATAS_GANTI} hari</h2>
          <p>{rk.kedaluwarsa} siswa belum mengganti sandi awal lebih dari {HARI_BATAS_GANTI} hari. Keluarkan ulang dengan sandi acak baru.</p>
          <Pengeluar aksi={resetKedaluwarsa} sisaAwal={rk.kedaluwarsa} label="Reset sandi yang lewat batas" />
        </>
      )}

      <h2 style={{ marginTop: "2.5rem" }}>Terbitkan sandi per kelas atau semua siswa</h2>
      <TerbitkanPerKelas />

      <h2 style={{ marginTop: "2.5rem" }}>Lengkapi daftar yang kurang</h2>
      <LengkapiKurang />

      <h2 style={{ marginTop: "2.5rem" }}>Siswa lupa kata sandi</h2>
      <p>Mengganti dengan kata sandi acak baru di Data Induk (berlaku di tiga aplikasi). Siswa wajib menggantinya lagi saat masuk. Tercatat di audit log.</p>
      <ResetSandi />
    </>
  );
}
