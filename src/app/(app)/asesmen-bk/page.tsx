import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { tugaskanAsesmen, tutupAsesmen } from "./actions";

const f = { padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" } as const;

export default async function AsesmenBk({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) redirect("/");
  const { ok, e } = await searchParams;
  const sb = await bkServer();
  const hari = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const depan = new Date(Date.now() + 7 * 86400000).toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

  const { data: g } = await sb.from("guru").select("id").eq("user_id", sesi.user.id).maybeSingle();
  const { data: pn } = g ? await sb.from("penugasan_bk").select("rombel_id").eq("guru_id", g.id).eq("aktif", true) : { data: [] as any[] };
  const rid = [...new Set((pn ?? []).map((x: any) => x.rombel_id))];
  const [{ data: rb }, { data: ins }, { data: pen }] = await Promise.all([
    rid.length ? sb.from("rombel").select("id,nama").in("id", rid).order("nama") : Promise.resolve({ data: [] as any[] }),
    sb.from("asesmen_instrumen").select("id,judul,deskripsi").eq("aktif", true).order("id"),
    sb.from("asesmen_penugasan").select("id,rombel_id,mulai,selesai,aktif,instrumen:instrumen_id(judul),rombel:rombel_id(nama)").order("id", { ascending: false }).limit(60),
  ]);
  // Kemajuan pengisian per penugasan
  const kemajuan = await Promise.all((pen ?? []).map(async (p: any) => {
    const [{ count: sudah }, { count: total }] = await Promise.all([
      sb.from("asesmen_hasil").select("id", { count: "exact", head: true }).eq("penugasan_id", p.id),
      sb.from("murid").select("id", { count: "exact", head: true }).eq("rombel_id", p.rombel_id).eq("status", "aktif"),
    ]);
    return [p.id, { sudah: sudah ?? 0, total: total ?? 0 }] as const;
  }));
  const prog = new Map(kemajuan);
  const tgl = (d: string) => new Date(d + "T00:00:00+07:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

  return (
    <>
      <h1>Asesmen siswa</h1>
      <p>Tugaskan angket kepada rombel Anda dan lihat hasilnya. Hasil bersifat <strong>rahasia (hanya guru BK)</strong> dan dipakai sebagai bahan percakapan, bukan diagnosis atau label.</p>
      {ok && <div className="info">Tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      <h2 style={{ marginTop: "1.5rem" }}>Tugaskan asesmen</h2>
      {(rb ?? []).length === 0 ? <p>Anda belum memiliki penugasan rombel.</p> : (
        <form action={tugaskanAsesmen} style={{ maxWidth: 720 }}>
          <div className="bidang"><label htmlFor="instrumen">Instrumen</label>
            <select id="instrumen" name="instrumen" required defaultValue="" style={{ ...f, width: "100%" }}>
              <option value="" disabled>Pilih instrumen…</option>
              {(ins ?? []).map((i: any) => <option key={i.id} value={i.id}>{i.judul}: {i.deskripsi}</option>)}
            </select></div>
          <fieldset style={{ border: "1px solid var(--garis)", borderRadius: 6, background: "var(--putih)", padding: ".6rem 1rem", marginBottom: ".8rem" }}>
            <legend>Rombel</legend>
            <div style={{ columns: "180px" }}>{(rb ?? []).map((r: any) => <label key={r.id} style={{ display: "block" }}><input type="checkbox" name="rombel" value={r.id} /> {r.nama}</label>)}</div>
          </fieldset>
          <div className="baris" style={{ marginBottom: ".8rem" }}>
            <label className="kecil">Mulai <input type="date" name="mulai" defaultValue={hari} required /></label>
            <label className="kecil">Sampai <input type="date" name="selesai" defaultValue={depan} required /></label>
            <button className="tombol tombol-auto" type="submit">Tugaskan</button>
          </div>
          <small>Siswa mendapat pemberitahuan di lonceng mereka.</small>
        </form>)}

      <h2 style={{ marginTop: "2rem" }}>Penugasan</h2>
      <table className="tabel">
        <thead><tr><th>Instrumen</th><th>Rombel</th><th>Periode</th><th>Terisi</th><th></th></tr></thead>
        <tbody>
          {(pen ?? []).length === 0 && <tr><td colSpan={5}>Belum ada.</td></tr>}
          {(pen ?? []).map((p: any) => {
            const k = prog.get(p.id);
            return (
              <tr key={p.id}>
                <td>{p.instrumen?.judul}</td><td>{p.rombel?.nama}</td>
                <td>{tgl(p.mulai)} - {tgl(p.selesai)}{!p.aktif && <> <span className="lencana">ditutup</span></>}</td>
                <td>{k?.sudah}/{k?.total}</td>
                <td><Link href={`/asesmen-bk/${p.id}`}>Hasil</Link>{p.aktif && (
                  <form action={tutupAsesmen} style={{ display: "inline", marginLeft: ".6rem" }}><input type="hidden" name="id" value={p.id} /><button className="tombol pelan" type="submit">Tutup</button></form>)}</td>
              </tr>);
          })}
        </tbody>
      </table>
    </>
  );
}
