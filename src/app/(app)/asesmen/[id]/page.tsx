import { notFound, redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import type { Instrumen } from "@/lib/asesmen";
import { kirimAsesmen } from "../actions";

export default async function IsiAsesmen({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const { id } = await params;
  const { e } = await searchParams;
  const sb = await bkServer();
  const [{ data: pen }, { data: sudah }] = await Promise.all([
    sb.from("asesmen_penugasan").select("id,mulai,selesai,aktif,instrumen:instrumen_id(*)").eq("id", Number(id)).maybeSingle(),
    sb.from("asesmen_hasil").select("id").eq("penugasan_id", Number(id)).maybeSingle(),
  ]);
  if (!pen) notFound();
  if (sudah) redirect(`/asesmen/hasil/${sudah.id}`);
  const hari = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const ins = (pen as any).instrumen as Instrumen;
  if (!pen!.aktif || hari < pen!.mulai || hari > pen!.selesai) return <div className="galat">Asesmen ini sedang tidak dibuka.</div>;

  return (
    <>
      <h1>{ins.judul}</h1>
      {ins.pengantar && <p style={{ maxWidth: 680 }}>{ins.pengantar}</p>}
      {e && <div className="galat" role="alert">{e}</div>}
      <form action={kirimAsesmen} style={{ maxWidth: 720 }}>
        <input type="hidden" name="penugasan" value={pen!.id} />
        {ins.butir.map((b) => (
          <fieldset key={b.no} style={{ border: "1px solid var(--garis)", borderRadius: 6, background: "var(--putih)", padding: ".6rem .9rem", marginBottom: ".6rem" }}>
            <legend style={{ fontWeight: 600 }}>{b.no}. {b.teks}</legend>
            <div className="baris">
              {ins.skala.map((s) => (
                <label key={s.nilai} style={{ display: "inline-flex", gap: ".3rem", alignItems: "center", fontSize: ".92rem" }}>
                  <input type="radio" name={`b_${b.no}`} value={s.nilai} required /> {s.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <button className="tombol tombol-auto" type="submit">Kirim jawaban</button>
        <p><small>Jawabanmu hanya dapat dilihat guru BK yang bertugas. Bisa diisi sekali.</small></p>
      </form>
    </>
  );
}
