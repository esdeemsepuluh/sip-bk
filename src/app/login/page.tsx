import { loginGuru, loginSiswa } from "./actions";

export default async function Masuk({ searchParams }: { searchParams: Promise<{ sebagai?: string; e?: string }> }) {
  const { sebagai = "guru", e } = await searchParams;
  const siswa = sebagai === "siswa";
  return (
    <main className="masuk">
      <section className="masuk-sisi">
        <div className="masuk-merek">
          <img src="/brand/logo-sekolah.png" alt="Logo SMK Negeri 10 Semarang" width={84} height={80} />
          <div>
            <h1>SIP-BK</h1>
            <p>Sistem Informasi &amp; Pelayanan Bimbingan Konseling<br />SMK Negeri 10 Semarang</p>
          </div>
        </div>
        <small>Isi percakapan hanya dapat dibaca oleh guru BK yang bertugas.</small>
      </section>
      <section className="masuk-isi">
        <div className="kartu-masuk">
          <h2>Masuk</h2>
          <div className="tab" role="tablist" aria-label="Masuk sebagai">
            <a href="/login?sebagai=guru" aria-current={!siswa ? "page" : undefined}>Guru</a>
            <a href="/login?sebagai=siswa" aria-current={siswa ? "page" : undefined}>Siswa</a>
          </div>
          {e && <div className="galat" role="alert">{e}</div>}
          {siswa ? (
            <form action={loginSiswa}>
              <div className="bidang"><label htmlFor="nisn">NISN</label>
                <input id="nisn" name="nisn" inputMode="numeric" autoComplete="username" required /></div>
              <div className="bidang"><label htmlFor="sandi">Kata sandi</label>
                <input id="sandi" name="sandi" type="password" autoComplete="current-password" required />
                <small>Masuk pertama kali: tanggal lahir dengan format HHBBTTTT, lalu kamu akan diminta menggantinya.</small></div>
              <button className="tombol" type="submit">Masuk</button>
            </form>
          ) : (
            <form action={loginGuru}>
              <div className="bidang"><label htmlFor="email">Email Data Induk</label>
                <input id="email" name="email" type="email" autoComplete="username" required /></div>
              <div className="bidang"><label htmlFor="sandi">Kata sandi</label>
                <input id="sandi" name="sandi" type="password" autoComplete="current-password" required />
                <small>Sama dengan akun di aplikasi Data Induk.</small></div>
              <button className="tombol" type="submit">Masuk</button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
