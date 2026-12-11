import Link from "next/link";
import { ambilSesi, modeAktif, NAMA_MODE } from "@/lib/peran";

export default async function Beranda() {
  const sesi = (await ambilSesi())!;
  const { mode, menu } = await modeAktif(sesi.peran);
  return (
    <>
      <h1>Selamat datang, {sesi.nama}</h1>
      <p>Anda sedang berperan sebagai <span className="lencana">{NAMA_MODE[mode]}</span></p>
      <ul className="daftar-modul">
        {menu.map((m) => (
          <li key={m.href}>
            <Link href={m.href}>{m.label}</Link>
            <p>{m.tahap <= 1 ? "Tersedia" : `Dikerjakan pada tahap ${m.tahap}`}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
