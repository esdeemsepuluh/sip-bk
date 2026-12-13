import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { BATAS_RAHASIA, KATEGORI, URGENSI, type Kategori } from "@/lib/layanan";
import { PanelBantuan } from "../PanelBantuan";
import { buatKonsultasi } from "../actions";

export default async function KonsultasiBaru({ searchParams }: { searchParams: Promise<{ kategori?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const { kategori, e } = await searchParams;
  const kat = kategori as Kategori | undefined;
  const info = kat ? KATEGORI[kat] : undefined;

  if (!info) {
    return (
      <>
        <h1>Mulai konsultasi</h1>
        <p>Pilih topik yang paling dekat dengan yang kamu alami.</p>
        <ul className="daftar-modul">
          {(Object.keys(KATEGORI) as Kategori[]).map((k) => (
            <li key={k}><Link href={`/konsultasi/baru?kategori=${k}`}>{KATEGORI[k].label}</Link><p>{KATEGORI[k].ket}</p></li>
          ))}
        </ul>
        <div style={{ marginTop: "1.5rem" }}><PanelBantuan /></div>
      </>
    );
  }
  return (
    <>
      <h1>{info.label}</h1>
      <details open className="tips">
        <summary>Coba dulu langkah kecil ini</summary>
        <ul>{info.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
        <p><small>Langkah ini hanya membantu sementara dan tidak menggantikan guru BK. Bila masih terasa berat, ceritakan di bawah.</small></p>
      </details>
      {e && <div className="galat" role="alert">{e}</div>}
      <form action={buatKonsultasi} style={{ maxWidth: 640, marginTop: "1rem" }}>
        <input type="hidden" name="kategori" value={kat} />
        <fieldset style={{ border: "1px solid var(--garis)", borderRadius: 6, background: "var(--putih)", padding: ".8rem 1rem" }}>
          <legend>Seberapa mendesak?</legend>
          {(Object.keys(URGENSI) as (keyof typeof URGENSI)[]).map((u) => (
            <label key={u} style={{ display: "block", padding: ".2rem 0" }}><input type="radio" name="urgensi" value={u} defaultChecked={u === "biasa"} /> {URGENSI[u]}</label>
          ))}
        </fieldset>
        <div className="bidang" style={{ marginTop: "1rem" }}>
          <label htmlFor="isi">Ceritakan dengan caramu sendiri</label>
          <textarea id="isi" name="isi" rows={7} required minLength={10} maxLength={3000}
            style={{ width: "100%", padding: ".7rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }}
            placeholder="Apa yang terjadi, sejak kapan, dan bagaimana perasaanmu?" />
          <small>Hanya guru BK yang bertugas yang membaca ini. Temanmu tidak bisa melihatnya.</small>
        </div>
        <label style={{ display: "block", margin: ".8rem 0" }}><input type="checkbox" name="paham" /> {BATAS_RAHASIA}</label>
        <button className="tombol tombol-auto" type="submit">Kirim ke guru BK</button>
      </form>
      <div style={{ marginTop: "1.5rem" }}><PanelBantuan /></div>
    </>
  );
}
