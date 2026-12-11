import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi, modeAktif, NAMA_MODE } from "@/lib/peran";
import { keluar } from "../login/actions";
import { gantiMode } from "./aksi";

export default async function KerangkaApp({ children }: { children: React.ReactNode }) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  if (sesi.user.app_metadata?.wajib_ganti_password) redirect("/ganti-password");
  if (sesi.peran.length === 0) redirect("/menunggu");
  const { mode, tersedia, menu } = await modeAktif(sesi.peran);
  return (
    <div className="kerangka">
      <aside className="samping">
        <div className="merek" title="Sistem Informasi &amp; Pelayanan Bimbingan Konseling">SIP-BK</div>
        {tersedia.length > 1 && (
          <form action={gantiMode} className="mode" aria-label="Ganti peran">
            <span className="mode-label">Berperan sebagai</span>
            {tersedia.map((m) => (
              <button key={m} name="mode" value={m} type="submit" aria-pressed={m === mode}>{NAMA_MODE[m]}</button>
            ))}
          </form>
        )}
        <nav aria-label="Menu utama">
          <Link href="/">Beranda</Link>
          {menu.map((m) => (
            <Link key={m.href} href={m.href}>
              {m.label}{m.tahap > 1 && <span className="nanti">Tahap {m.tahap}</span>}
            </Link>
          ))}
        </nav>
        <div className="pengguna">
          {sesi.nama}
          <form action={keluar}><button type="submit">Keluar</button></form>
        </div>
      </aside>
      <main className="utama">{children}</main>
    </div>
  );
}
