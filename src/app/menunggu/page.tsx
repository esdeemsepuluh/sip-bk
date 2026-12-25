import { keluar } from "../login/actions";
import { bkServer } from "@/lib/supabase/server";
import { bkAdmin } from "@/lib/supabase/admin";

export default async function Menunggu() {
  // Bedakan akun siswa (terhubung ke data murid) dari akun guru baru.
  let siswa = false;
  try {
    const { data: { user } } = await (await bkServer()).auth.getUser();
    if (user) {
      const { data } = await bkAdmin().from("murid").select("id").eq("user_id", user.id).limit(1);
      siswa = !!data?.length;
    }
  } catch { /* tampilkan pesan umum */ }
  return (
    <main className="tengah">
      <div className="kotak">
        <img className="logo-kotak" src="/brand/logo-sekolah.png" alt="Logo SMK Negeri 10 Semarang" width={56} height={53} />
        {siswa ? (<>
          <h2>Akun siswamu belum aktif sepenuhnya</h2>
          <p>Login berhasil, tetapi akunmu belum mendapat peran siswa. Keluar, lalu masuk lagi lewat halaman Masuk siswa dengan NISN. Bila tetap begini, hubungi admin BK.</p>
        </>) : (<>
          <h2>Akun menunggu persetujuan</h2>
          <p>Login Anda berhasil, tetapi akun ini belum dihubungkan ke data guru atau belum mendapat peran. Minta admin BK menyetujui akun Anda di menu Persetujuan akun guru.</p>
        </>)}
        <form action={keluar}><button className="tombol pelan" type="submit">Keluar</button></form>
      </div>
    </main>
  );
}
