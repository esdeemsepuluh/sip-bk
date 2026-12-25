import { Suspense } from "react";
import Link from "next/link";
import { ambilSesi, modeAktif, NAMA_MODE } from "@/lib/peran";
import { BerandaSiswa } from "./BerandaSiswa";
import { Ikon } from "./Ikon";
import { Rangka } from "../Rangka";
import { DasborStaf } from "./DasborStaf";
import { rentangValid } from "@/lib/rentang-hadir";

export default async function Beranda({ searchParams }: { searchParams: Promise<{ rentang?: string }> }) {
  const { rentang } = await searchParams;
  const sesi = (await ambilSesi())!;
  const { mode, menu } = await modeAktif(sesi.peran);
  if (mode === "siswa") {
    return (<>
      <Suspense fallback={<Rangka />}><BerandaSiswa nama={sesi.nama} rentang={rentangValid(rentang)} /></Suspense>
      <h2 style={{ marginTop: "2rem" }}>Menu</h2>
      <ul className="daftar-modul">
        {menu.map((m) => (
          <li key={m.href}>
            <Link href={m.href} className="modul"><span className="modul-ikon"><Ikon href={m.href} /></span>{m.label}</Link>
          </li>
        ))}
      </ul>
    </>);
  }
  return (
    <>
      <h1>Selamat datang, {sesi.nama}</h1>
      <p>Anda sedang berperan sebagai <span className="lencana">{NAMA_MODE[mode]}</span></p>
      <Suspense fallback={<Rangka />}><DasborStaf peranLabel={NAMA_MODE[mode]} /></Suspense>
      <h2 style={{ marginTop: "1.5rem" }}>Pintasan menu</h2>
      <ul className="daftar-modul">
        {menu.map((m) => (
          <li key={m.href}>
            <Link href={m.href} className="modul">
              <span className="modul-ikon"><Ikon href={m.href} /></span>
              <span className="modul-teks">
                {m.label}
                {m.tahap > 1 && <small>{`Dikerjakan pada tahap ${m.tahap}`}</small>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
