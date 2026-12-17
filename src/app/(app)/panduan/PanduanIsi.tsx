import Link from "next/link";
import { NAMA_MODE, type Mode, type MenuItem } from "@/lib/peran";
import { PENGANTAR, umum, susunPanduan, type Bagian } from "@/lib/panduan";
import { Ikon } from "../Ikon";

function Kartu({ b, buka = true }: { b: Bagian; buka?: boolean }) {
  return (
    <li className="pandu-bagian">
      <header>
        <span className="modul-ikon"><Ikon href={b.href} /></span>
        <h2>{b.judul}</h2>
      </header>
      <p>{b.ringkas}</p>
      <ol>{b.langkah.map((l, i) => <li key={i}>{l}</li>)}</ol>
      {b.catatan && <div className="pandu-catatan"><strong>Perlu diketahui:</strong> {b.catatan}</div>}
      {buka && b.href !== "/login" && <Link className="pandu-buka" href={b.href}>Buka menu ini →</Link>}
    </li>
  );
}

export function PanduanIsi({ mode, tersedia, menu }: { mode: Mode; tersedia: Mode[]; menu: MenuItem[] }) {
  const bagian = susunPanduan(mode, menu);
  const lain = tersedia.filter((m) => m !== mode);
  return (
    <>
      <h1>Panduan</h1>
      <p className="pandu-intro">
        <span className="pandu-peran">Peran aktif: <span className="lencana">{NAMA_MODE[mode]}</span></span><br />
        {PENGANTAR[mode]}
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
        {umum(mode).map((b) => <Kartu key={b.href} b={b} buka={false} />)}
      </ul>
    </>
  );
}
