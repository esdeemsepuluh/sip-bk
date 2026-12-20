import Link from "next/link";
import { NAMA_MODE, type Mode, type MenuItem } from "@/lib/peran";
import { PANDUAN, UMUM_AKUN } from "@/lib/panduan";
import { Ikon } from "../Ikon";

type Bagian = {
  href: string;
  judul: string;
  ringkas: string;
  langkah: string[];
  catatan?: string;
};

function Kartu({ b, buka = true }: { b: Bagian; buka?: boolean }) {
  return (
    <li className="pandu-bagian">
      <header>
        <span className="modul-ikon"><Ikon href={b.href} /></span>
        <h2>{b.judul}</h2>
      </header>
      <p>{b.ringkas}</p>
      {b.langkah.length > 0 && (
        <ol>{b.langkah.map((l, i) => <li key={i}>{l}</li>)}</ol>
      )}
      {b.catatan && <div className="pandu-catatan"><strong>Perlu diketahui:</strong> {b.catatan}</div>}
      {buka && b.href !== "/login" && <Link className="pandu-buka" href={b.href}>Buka menu ini →</Link>}
    </li>
  );
}

export function PanduanIsi({ mode, tersedia, menu }: { mode: Mode; tersedia: Mode[]; menu: MenuItem[] }) {
  const panduan = PANDUAN[mode];
  const bagian: Bagian[] = menu
    .filter((item) => item.tahap === 1 && item.href !== "/panduan")
    .map((item) => {
      const petunjuk = panduan.menu.find(([judul]) => (
        judul === item.label ||
        judul.includes(item.label) ||
        item.label.includes(judul)
      ));
      return {
        href: item.href,
        judul: item.label,
        ringkas: petunjuk?.[1] ?? `Gunakan menu ${item.label}.`,
        langkah: [],
      };
    });
  const lain = tersedia.filter((m) => m !== mode);
  const umum: Bagian[] = [
    {
      href: "/ganti-password",
      judul: "Akun dan kata sandi",
      ringkas: UMUM_AKUN,
      langkah: [],
    },
  ];
  return (
    <>
      <h1>Panduan</h1>
      <p className="pandu-intro">
        <span className="pandu-peran">Peran aktif: <span className="lencana">{NAMA_MODE[mode]}</span></span><br />
        {panduan.ringkas}
      </p>
      {lain.length > 0 && (
        <p className="pandu-intro"><small>Akun Anda juga punya peran {lain.map((m) => NAMA_MODE[m]).join(", ")}. Ganti peran lewat kartu nama di bagian bawah menu, dan panduan ini akan menyesuaikan.</small></p>
      )}

      <h2 style={{ marginTop: "1.75rem" }}>Menu untuk peran {NAMA_MODE[mode]}</h2>
      <ul className="pandu-daftar">
        {bagian.map((b) => <Kartu key={b.href} b={b} />)}
      </ul>

      <h2 style={{ marginTop: "2rem" }}>Untuk semua pengguna</h2>
      <ul className="pandu-daftar">
        {umum.map((b) => <Kartu key={b.href} b={b} buka={false} />)}
      </ul>
    </>
  );
}
