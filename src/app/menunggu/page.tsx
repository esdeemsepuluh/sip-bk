import { keluar } from "../login/actions";

export default function Menunggu() {
  return (
    <main className="tengah">
      <div className="kotak">
        <img className="logo-kotak" src="/brand/logo-sekolah.png" alt="Logo SMK Negeri 10 Semarang" width={56} height={53} />
        <h2>Akun menunggu persetujuan</h2>
        <p>Login Anda berhasil, tetapi akun ini belum dihubungkan ke data guru atau belum mendapat peran. Minta admin BK menyetujui akun Anda di menu Persetujuan akun guru.</p>
        <form action={keluar}><button className="tombol pelan" type="submit">Keluar</button></form>
      </div>
    </main>
  );
}
