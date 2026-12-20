import { gantiSandi } from "./actions";
import { InputSandi } from "../InputSandi";
import { TombolKirim } from "../TombolKirim";

export default async function GantiPassword({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <main className="tengah">
      <div className="kotak">
        <img className="logo-kotak" src="/brand/logo-sekolah.png" alt="Logo SMK Negeri 10 Semarang" width={56} height={53} />
        <h2>Buat kata sandi baru</h2>
        <p>Kata sandi awal hanya untuk masuk pertama kali. Buat kata sandi yang hanya kamu yang tahu. Kata sandi ini juga dipakai untuk SIMGUWA dan SIMEKS.</p>
        {e && <div className="galat" role="alert">{e}</div>}
        <form action={gantiSandi}>
          <div className="bidang"><label htmlFor="baru">Kata sandi baru</label>
            <InputSandi id="baru" name="baru" autoComplete="new-password" />
            <small>Minimal 8 karakter, campuran huruf dan angka.</small></div>
          <div className="bidang"><label htmlFor="ulang">Ulangi kata sandi baru</label>
            <InputSandi id="ulang" name="ulang" autoComplete="new-password" /></div>
          <TombolKirim memproses="Menyimpan…">Simpan kata sandi</TombolKirim>
        </form>
      </div>
    </main>
  );
}
