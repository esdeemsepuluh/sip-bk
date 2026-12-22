import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";
import { bkAdmin } from "@/lib/supabase/admin";
import { menonjol, ringkasSkor, type Instrumen } from "@/lib/asesmen";

const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function HasilKelas({ params }: { params: Promise<{ id: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) redirect("/");
  const { id } = await params;
  const sb = await bkServer();
  const { data: p } = await sb.from("asesmen_penugasan").select("id,rombel_id,mulai,selesai,instrumen:instrumen_id(*),rombel:rombel_id(nama)").eq("id", Number(id)).maybeSingle();
  if (!p) notFound();
  const ins = (p as any).instrumen as Instrumen;
  const [{ data: hasil }, { data: murid }] = await Promise.all([
    sb.from("asesmen_hasil").select("id,murid_id,skor,ada_risiko,selesai_pada,murid:murid_id(nama,master_murid_id,foto_versi)").eq("penugasan_id", p!.id).order("id").limit(300),
    sb.from("murid").select("id,nama").eq("rombel_id", p!.rombel_id).eq("status", "aktif").order("nama").limit(300),
  ]);
  await bkAdmin().from("audit_log").insert({ school_id: S, user_id: sesi.user.id, aksi: "buka hasil asesmen kelas", tabel: "asesmen_penugasan", rekaman_id: String(p!.id) });

  const baris = (hasil ?? []).map((h: any) => {
    const r = ringkasSkor(ins, (h.skor ?? {}) as Record<string, number>);
    return { h, r, top: menonjol(ins, r) };
  }).sort((a: any, b: any) => (b.h.ada_risiko ? 1 : 0) - (a.h.ada_risiko ? 1 : 0) || a.h.murid?.nama.localeCompare(b.h.murid?.nama));
  const sudahIds = new Set((hasil ?? []).map((h: any) => h.murid_id));
  const belum = (murid ?? []).filter((m: any) => !sudahIds.has(m.id));
  // Ringkasan kelas: rata-rata per dimensi dan jumlah siswa yang dimensi tertingginya itu
  const rataKelas = ins.dimensi.map((d) => {
    const nilai = baris.map((b: any) => b.r.find((x: any) => x.kode === d.kode)?.rata ?? 0);
    const pucuk = baris.filter((b: any) => b.top.some((t: any) => t.kode === d.kode)).length;
    return { ...d, rata: nilai.length ? nilai.reduce((a: number, c: number) => a + c, 0) / nilai.length : 0, pucuk };
  });

  return (
    <>
      <h1>{ins.judul}: {(p as any).rombel?.nama}</h1>
      <p><Link href="/asesmen-bk">Kembali</Link> · {baris.length} dari {(murid ?? []).length || baris.length} siswa sudah mengisi. Hasil ini rahasia dan bukan diagnosis; gunakan untuk memilih siswa yang diajak berbincang dan untuk merancang layanan klasikal.</p>

      {baris.some((b: any) => b.h.ada_risiko) && <div className="galat" role="alert"><strong>Ada jawaban yang perlu perhatian segera.</strong> Siswa bertanda di tabel memberi jawaban pada butir yang ditandai berisiko. Jangkau secepatnya dengan cara yang hangat.</div>}

      <h2>Ringkasan kelas</h2>
      <table className="tabel">
        <thead><tr><th>Dimensi</th><th>Rata-rata kelas</th><th>Siswa dengan kecenderungan ini</th></tr></thead>
        <tbody>{[...rataKelas].sort((a, b) => b.rata - a.rata).map((d) => <tr key={d.kode}><td>{d.nama}</td><td>{d.rata.toFixed(2)}</td><td>{d.pucuk}</td></tr>)}</tbody>
      </table>

      <h2 style={{ marginTop: "1.5rem" }}>Hasil per siswa</h2>
      <table className="tabel">
        <thead><tr><th>Siswa</th><th>{ins.tipe === "kebutuhan" ? "Kebutuhan menonjol" : "Kecenderungan tertinggi"}</th>{ins.dimensi.map((d) => <th key={d.kode} title={d.nama}>{d.kode.length > 3 ? d.kode.slice(0, 3) : d.kode}</th>)}</tr></thead>
        <tbody>
          {baris.length === 0 && <tr><td colSpan={2 + ins.dimensi.length}>Belum ada yang mengisi.</td></tr>}
          {baris.map(({ h, r, top }: any) => (
            <tr key={h.id} className={h.ada_risiko ? "baris-merah" : undefined}>
              <td><Avatar sebaris jenis="murid" id={h.murid?.master_murid_id} versi={h.murid?.foto_versi} nama={h.murid?.nama ?? ""} ukuran={28} />{h.murid?.nama}{h.ada_risiko && <> <span className="lencana merah">PERLU PERHATIAN</span></>}</td>
              <td>{top.length ? top.map((t: any) => t.nama).join(", ") : "-"}</td>
              {ins.dimensi.map((d) => <td key={d.kode}>{(r.find((x: any) => x.kode === d.kode)?.rata ?? 0).toFixed(1)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {belum.length > 0 && <p style={{ marginTop: "1rem" }}><strong>Belum mengisi ({belum.length}):</strong> {belum.map((m: any) => m.nama).join(", ")}</p>}
    </>
  );
}
