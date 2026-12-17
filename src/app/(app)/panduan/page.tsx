import { redirect } from "next/navigation";
import { ambilSesi, modeAktif, NAMA_MODE } from "@/lib/peran";
import { PANDUAN, UMUM_AKUN } from "@/lib/panduan";

export default async function HalamanPanduan() {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  const { mode } = await modeAktif(sesi.peran);
  const p = PANDUAN[mode];
  return (
    <div className="panduan">
      <h1>{p.judul}</h1>
      <p>{p.ringkas}</p>
      <p><small>Panduan ini mengikuti peran yang sedang aktif: <strong>{NAMA_MODE[mode]}</strong>. Ganti peran lewat tombol akun di menu untuk melihat panduan peran lain.</small></p>
      <h2>Menu yang tersedia</h2>
      <dl>{p.menu.map(([a, b]) => (<div key={a}><dt>{a}</dt><dd>{b}</dd></div>))}</dl>
      <h2>Langkah awal</h2>
      <ol>{p.langkah.map((l) => <li key={l}>{l}</li>)}</ol>
      <h2>Akun dan kata sandi</h2>
      <p>{UMUM_AKUN}</p>
    </div>
  );
}
