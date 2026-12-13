import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { menonjol, ringkasSkor, type Instrumen } from "@/lib/asesmen";
import { PanelBantuan } from "../../../konsultasi/PanelBantuan";

export default async function HasilAsesmen({ params }: { params: Promise<{ id: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const { id } = await params;
  const sb = await bkServer();
  const { data: h } = await sb.from("asesmen_hasil").select("id,skor,ada_risiko,instrumen:instrumen_id(*)").eq("id", Number(id)).maybeSingle();
  if (!h) notFound();
  const ins = (h as any).instrumen as Instrumen;
  const r = ringkasSkor(ins, (h!.skor ?? {}) as Record<string, number>);
  const top = menonjol(ins, r);
  const maksRata = Math.max(...ins.skala.map((s) => s.nilai));

  return (
    <>
      <h1>Hasil: {ins.judul}</h1>
      {h!.ada_risiko && <PanelBantuan tegas />}
      <p>Terima kasih sudah mengisi. Hasil ini adalah gambaran singkat dari jawabanmu hari ini, <strong>bukan tes baku, bukan diagnosis, dan bukan penentu masa depanmu</strong>. Gunakan sebagai bahan berpikir dan berbincang dengan guru BK.</p>

      {ins.tipe === "kebutuhan" ? (
        top.length === 0 ? <div className="info">Belum ada kebutuhan yang menonjol dari jawabanmu. Kamu tetap boleh berkonsultasi kapan saja.</div> : (
          <>
            <h2>Hal yang ingin kamu dapatkan dukungannya</h2>
            <ul className="daftar-modul">
              {top.map((d) => (
                <li key={d.kode}><strong>{d.nama}</strong><p>{d.saran}</p>
                  <Link href={`/konsultasi/baru?kategori=${d.kode}`}>Konsultasi tentang {d.nama.toLowerCase()}</Link></li>
              ))}
            </ul>
          </>)
      ) : (
        <>
          <h2>{ins.tipe === "minat_bakat" ? "Kecenderungan minatmu yang paling kuat" : "Gaya belajar yang paling cocok untukmu"}</h2>
          {top.map((d) => (
            <article key={d.kode} className="gelembung" style={{ maxWidth: 720, marginBottom: ".6rem" }}>
              <strong>{d.nama}</strong>
              <p style={{ margin: ".3rem 0" }}>{d.deskripsi}</p>
              <p style={{ margin: ".3rem 0" }}><strong>Saran:</strong> {d.saran}</p>
            </article>
          ))}
        </>
      )}

      <h2 style={{ marginTop: "1.5rem" }}>Gambaran semua dimensi</h2>
      <div style={{ maxWidth: 560 }}>
        {r.map((d) => (
          <div key={d.kode} style={{ marginBottom: ".5rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: ".9rem" }}><span>{d.nama}</span><span>{d.rata.toFixed(1)} dari {maksRata}</span></div>
            <div style={{ background: "#e3edf1", borderRadius: 4, height: 10 }}><div style={{ width: `${(d.rata / maksRata) * 100}%`, background: "var(--teal)", height: 10, borderRadius: 4 }} /></div>
          </div>
        ))}
      </div>
      <p style={{ marginTop: "1rem" }}><Link href="/asesmen">Kembali ke Asesmen saya</Link></p>
    </>
  );
}
