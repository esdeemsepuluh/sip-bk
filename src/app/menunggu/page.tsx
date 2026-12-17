import { keluar } from "../login/actions";

export default function Menunggu() {
  return (
    <main className="tengah">
      <div className="kotak">
        <img className="logo-kotak ikon-app" src="/brand/ikon-sip-bk.png" alt="Ikon SIP-BK" width={56} height={56} />
        <h2>Akun menunggu persetujuan</h2>
        <p>Login Anda berhasil, tetapi akun ini belum dihubungkan ke data guru atau belum mendapat peran. Minta admin BK menyetujui akun Anda di menu Persetujuan akun guru.</p>
        <form action={keluar}><button className="tombol pelan" type="submit">Keluar</button></form>
      </div>
    </main>
  );
}
