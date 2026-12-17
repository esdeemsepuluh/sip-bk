import { loginGuru, loginSiswa } from "./actions";
import { KolomSandi } from "./KolomSandi";

// mode "siswa": hanya formulir siswa (tanpa tab). "guru": hanya formulir guru (halaman /staf). "campur": dua tab.
export type ModeMasuk = "siswa" | "guru" | "campur";

export async function FormMasuk({ mode, sebagai, e }: { mode: ModeMasuk; sebagai?: string; e?: string }) {
  const siswa = mode === "siswa" || (mode === "campur" && sebagai === "siswa");
  return (
    <main className="masuk">
      <section className="masuk-sisi">
        <div className="masuk-merek">
          <img className="ikon-app" src="/brand/ikon-sip-bk.png" alt="Ikon SIP-BK" width={84} height={84} />
          <div>
            <h1>SIP-BK</h1>
            <p>Sistem Informasi &amp; Pelayanan Bimbingan Konseling</p>
          </div>
        </div>
        <div className="masuk-sekolah">
          <img src="/brand/logo-sekolah.png" alt="Logo SMK Negeri 10 Semarang" width={30} height={29} />
          <span>SMK Negeri 10 Semarang</span>
        </div>
        <small>Isi percakapan hanya dapat dibaca oleh guru BK yang bertugas.</small>
      </section>
      <section className="masuk-isi">
        <div className="kartu-masuk">
          <h2>{mode === "guru" ? "Masuk guru" : mode === "siswa" ? "Masuk siswa" : "Masuk"}</h2>
          {mode === "campur" && (
            <div className="tab" role="tablist" aria-label="Masuk sebagai">
              <a href="/login?sebagai=guru" aria-current={!siswa ? "page" : undefined}>Guru</a>
              <a href="/login?sebagai=siswa" aria-current={siswa ? "page" : undefined}>Siswa</a>
            </div>
          )}
          {e && <div className="galat" role="alert">{e}</div>}
          {siswa ? (
            <form action={loginSiswa}>
              {mode === "siswa" && <input type="hidden" name="dari" value="khusus" />}
              <div className="bidang"><label htmlFor="nisn">NISN</label>
                <input id="nisn" name="nisn" inputMode="numeric" autoComplete="username" required /></div>
              <div className="bidang"><label htmlFor="sandi">Kata sandi</label>
                <KolomSandi id="sandi" name="sandi" autoComplete="current-password" />
                <small>Masuk pertama kali dengan kata sandi awal dari wali kelas, lalu kamu akan diminta menggantinya. Akun yang sama dipakai di SIMGUWA dan SIMEKS.</small></div>
              <button className="tombol" type="submit">Masuk</button>
            </form>
          ) : (
            <form action={loginGuru}>
              <div className="bidang"><label htmlFor="email">Email Data Induk</label>
                <input id="email" name="email" type="email" autoComplete="username" required /></div>
              <div className="bidang"><label htmlFor="sandi">Kata sandi</label>
                <KolomSandi id="sandi" name="sandi" autoComplete="current-password" />
                <small>Sama dengan akun di aplikasi Data Induk.</small></div>
              <button className="tombol" type="submit">Masuk</button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
