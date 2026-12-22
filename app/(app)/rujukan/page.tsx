import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";
import { KATEGORI_RUJUKAN } from "@/lib/layanan";
import { ubahRujukan } from "./actions";

const STATUS: Record<string, string> = { terkirim: "Baru", diterima: "Diterima", sedang_ditangani: "Sedang ditangani", selesai: "Selesai" };

export default async function RujukanMasuk({ searchParams }: { searchParams: Promise<{ tab?: string; ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) redirect("/");
  const { tab = "buka", ok, e } = await searchParams;
  const sb = await bkServer();
  const buka = tab !== "selesai";
  const { data } = await sb.from("rujukan").select("id,alasan,urgensi,kategori,status,tanggapan,dari_user,dibuat_pada,murid:murid_id(nama,master_murid_id,foto_versi,rombel:rombel_id(nama))")
    .in("status", buka ? ["terkirim", "diterima", "sedang_ditangani"] : ["selesai"]).order("id", { ascending: !buka ? false : true }).limit(100);
  const ids = [...new Set((data ?? []).map((r: any) => r.dari_user))];
  const { data: gr } = ids.length ? await sb.from("guru").select("user_id,nama,master_guru_id,foto_versi").in("user_id", ids) : { data: [] as any[] };
  const nama = new Map((gr ?? []).map((g: any) => [g.user_id, g.nama]));
  const fg = new Map((gr ?? []).map((g: any) => [g.user_id, g]));
  const baris = [...(data ?? [])].sort((a: any, b: any) => (a.urgensi === "darurat" ? 0 : 1) - (b.urgensi === "darurat" ? 0 : 1));
  const tgl = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

  return (
    <>
      <h1>Rujukan masuk</h1>
      <p>Rujukan dari guru wali dan wali kelas. Rujukan darurat terlihat oleh semua guru BK dan ditampilkan paling atas.</p>
      <nav className="tab-antrean" aria-label="Filter rujukan">
        <Link href="/rujukan?tab=buka" aria-current={buka ? "page" : undefined}>Belum selesai</Link>
        <Link href="/rujukan?tab=selesai" aria-current={!buka ? "page" : undefined}>Selesai</Link>
      </nav>
      {ok && <div className="info">Tersimpan. Pengirim mendapat pemberitahuan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}
      {baris.length === 0 && <p>Tidak ada rujukan.</p>}
      {baris.map((r: any) => (
        <article key={r.id} className="gelembung" style={{ maxWidth: 760, marginBottom: ".8rem", borderLeft: r.urgensi === "darurat" ? "4px solid var(--merah)" : undefined }}>
          <div><Avatar sebaris jenis="murid" id={r.murid?.master_murid_id} versi={r.murid?.foto_versi} nama={r.murid?.nama ?? ""} ukuran={28} /><strong>{r.murid?.nama}</strong> <small>({r.murid?.rombel?.nama}) · dari <Avatar sebaris jenis="guru" id={fg.get(r.dari_user)?.master_guru_id} versi={fg.get(r.dari_user)?.foto_versi} nama={nama.get(r.dari_user) ?? "guru"} ukuran={20} />{nama.get(r.dari_user) ?? "guru"} · {tgl(r.dibuat_pada)}</small>{" "}
            {r.urgensi === "darurat" ? <span className="lencana merah">DARURAT</span> : r.urgensi === "segera" ? <span className="lencana kuning">Segera</span> : null}
            <span className="lencana">{STATUS[r.status]}</span></div>
          {r.kategori?.length > 0 && <div><small>{(r.kategori as string[]).map((k) => KATEGORI_RUJUKAN[k] ?? k).join(" · ")}</small></div>}
          <p style={{ margin: ".4rem 0", whiteSpace: "pre-wrap" }}>{r.alasan}</p>
          {r.status !== "selesai" && (
            <form action={ubahRujukan}>
              <input type="hidden" name="id" value={r.id} />
              <textarea name="tanggapan" rows={2} defaultValue={r.tanggapan ?? ""} placeholder="Tanggapan untuk pengirim (wajib saat menyelesaikan)" aria-label="Tanggapan"
                style={{ width: "100%", padding: ".4rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
              <div className="baris" style={{ marginTop: ".4rem" }}>
                <button className="tombol pelan" name="status" value="diterima" type="submit">Diterima</button>
                <button className="tombol pelan" name="status" value="sedang_ditangani" type="submit">Sedang ditangani</button>
                <button className="tombol tombol-auto" name="status" value="selesai" type="submit">Selesai</button>
              </div>
            </form>)}
          {r.status === "selesai" && r.tanggapan && <p><strong>Tanggapan:</strong> {r.tanggapan}</p>}
        </article>
      ))}
    </>
  );
}
