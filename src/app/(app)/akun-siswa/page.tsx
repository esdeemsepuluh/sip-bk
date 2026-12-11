import { halamanAdmin } from "@/lib/peran";
import { bkAdmin } from "@/lib/supabase/admin";
import { PembuatAkun, ResetSandi } from "./PembuatAkun";

export const maxDuration = 60;
const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function AkunSiswa() {
  await halamanAdmin();
  const admin = bkAdmin();
  const hitung = async (f: (q: any) => any) =>
    (await f(admin.from("murid").select("id", { count: "exact", head: true }).eq("school_id", S).eq("status", "aktif"))).count ?? 0;
  const [total, punya, tanpaNisn, sisa] = await Promise.all([
    hitung((q) => q),
    hitung((q) => q.not("user_id", "is", null)),
    hitung((q) => q.is("nisn", null)),
    hitung((q) => q.is("user_id", null).not("nisn", "is", null)),
  ]);
  return (
    <>
      <h1>Akun siswa</h1>
      <p>Akun dibuat dari data siswa aktif hasil sinkron. Login memakai <strong>NISN</strong>. Kata sandi awal adalah <strong>tanggal lahir (HHBBTTTT)</strong>, dan siswa wajib menggantinya saat masuk pertama. Siswa tanpa tanggal lahir mendapat kata sandi acak. Tanggal lahir hanya dibaca sesaat dari Data Induk dan tidak disimpan di BK.</p>
      <table className="tabel">
        <tbody>
          <tr><td>Siswa aktif</td><td>{total}</td></tr>
          <tr><td>Sudah punya akun</td><td>{punya}</td></tr>
          <tr><td>Belum punya akun (NISN ada)</td><td>{sisa}</td></tr>
          <tr><td>Tanpa NISN (tidak bisa dibuatkan akun; lengkapi di Data Induk lalu sinkron ulang)</td><td>{tanpaNisn}</td></tr>
        </tbody>
      </table>

      <h2 style={{ marginTop: "2rem" }}>Buat akun</h2>
      <p>Pembuatan berjalan bertahap. Bila belum selesai dalam satu kali proses, tekan tombol lagi sampai sisanya 0.</p>
      <PembuatAkun sisaAwal={sisa} />

      <h2 style={{ marginTop: "2.5rem" }}>Siswa lupa kata sandi</h2>
      <p>Mengembalikan kata sandi ke kata sandi awal. Siswa akan diminta menggantinya lagi saat masuk. Tindakan ini tercatat di audit log.</p>
      <ResetSandi />
    </>
  );
}
