"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Lonceng } from "./Lonceng";
import { Ikon } from "./Ikon";

type Menu = { href: string; label: string; tahap: number };
type Opsi = { nilai: string; label: string };

type Props = {
  menu: Menu[];
  nama: string;
  fotoUrl?: string | null;
  modeAktif: string;
  opsiMode: Opsi[];
  belumDibaca: number;
  gantiMode: (fd: FormData) => void | Promise<void>;
  keluar: () => void | Promise<void>;
  children: React.ReactNode;
};

const garisIkon = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function Kerangka({ menu, nama, fotoUrl, modeAktif, opsiMode, belumDibaca, gantiMode, keluar, children }: Props) {
  const lokasi = usePathname();
  const [buka, setBuka] = useState(false);
  const [akun, setAkun] = useState(false);

  // Laci menutup sendiri setelah berpindah halaman.
  useEffect(() => { setBuka(false); setAkun(false); }, [lokasi]);

  useEffect(() => {
    if (!buka) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setBuka(false); setAkun(false); } };
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [buka]);

  const aktif = (href: string) => (href === "/" ? lokasi === "/" : lokasi === href || lokasi.startsWith(href + "/"));
  const awal = (nama.trim()[0] ?? "?").toUpperCase();
  const labelMode = opsiMode.find((o) => o.nilai === modeAktif)?.label ?? "";
  const tutup = () => { setBuka(false); setAkun(false); };

  return (
    <div className="kerangka">
      <header className="topbar">
        <button type="button" className="tombol-ikon" onClick={() => setBuka(true)} aria-label="Buka menu" aria-expanded={buka} aria-controls="laci-menu">
          <svg width="22" height="22" viewBox="0 0 24 24" {...garisIkon} aria-hidden="true"><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h10" /></svg>
        </button>
        <Link href="/" className="merek-atas" aria-label="SIP-BK, ke beranda">
          <img src="/brand/logo-sekolah.png" alt="" width={28} height={27} />
          <span>SIP-BK</span>
        </Link>
        <Lonceng awal={belumDibaca} />
      </header>

      <div className={`tirai${buka ? " buka" : ""}`} onClick={tutup} aria-hidden="true" />

      <aside id="laci-menu" className={`laci${buka ? " buka" : ""}`} aria-label="Menu utama">
        <div className="laci-kepala">
          <img src="/brand/logo-sekolah.png" alt="Logo SMK Negeri 10 Semarang" width={44} height={42} />
          <div className="laci-judul" title="Sistem Informasi &amp; Pelayanan Bimbingan Konseling">
            <strong>SIP-BK</strong>
            <span>SMK Negeri 10 Semarang</span>
          </div>
          <button type="button" className="tombol-ikon terang" onClick={tutup} aria-label="Tutup menu">
            <svg width="20" height="20" viewBox="0 0 24 24" {...garisIkon} aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6 6 18" /></svg>
          </button>
        </div>

        <nav className="laci-menu" aria-label="Modul">
          <Link href="/" className={aktif("/") ? "aktif" : undefined} aria-current={aktif("/") ? "page" : undefined}>
            <Ikon href="/" /><span>Beranda</span>
          </Link>
          {menu.map((m) => (
            <Link key={m.href} href={m.href} className={aktif(m.href) ? "aktif" : undefined} aria-current={aktif(m.href) ? "page" : undefined}>
              <Ikon href={m.href} />
              <span>{m.label}</span>
              {m.tahap > 1 && <small className="nanti">Tahap {m.tahap}</small>}
            </Link>
          ))}
        </nav>

        <div className="akun">
          {akun && (
            <div className="akun-panel" role="group" aria-label="Akun dan peran">
              {opsiMode.length > 1 && (
                <form action={gantiMode} onSubmit={tutup} aria-label="Ganti peran">
                  <p className="akun-label">Berperan sebagai</p>
                  {opsiMode.map((o) => (
                    <button key={o.nilai} name="mode" value={o.nilai} type="submit" aria-pressed={o.nilai === modeAktif} className="pilih-peran">
                      <span>{o.label}</span>
                      {o.nilai === modeAktif && (
                        <svg width="16" height="16" viewBox="0 0 24 24" {...garisIkon} aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
                      )}
                    </button>
                  ))}
                </form>
              )}
              <form action={keluar}>
                <button type="submit" className="pilih-peran keluar">
                  <span>Keluar</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" {...garisIkon} aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg>
                </button>
              </form>
            </div>
          )}
          <button type="button" className="akun-tombol" onClick={() => setAkun((v) => !v)} aria-expanded={akun} aria-label={`Akun ${nama}, peran ${labelMode}`}>
            {fotoUrl ? <img data-tanpa-zoom className="avatar" src={fotoUrl} alt="" width={36} height={36} style={{ objectFit: "cover" }} /> : <span className="avatar" aria-hidden="true">{awal}</span>}
            <span className="akun-nama"><strong>{nama}</strong><small>{labelMode}</small></span>
            <svg className={`panah${akun ? " naik" : ""}`} width="18" height="18" viewBox="0 0 24 24" {...garisIkon} aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
          </button>
        </div>
      </aside>

      <main className="utama">{children}</main>
    </div>
  );
}
