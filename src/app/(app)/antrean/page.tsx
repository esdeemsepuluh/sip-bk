import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";
import { KATEGORI, lama, type Kategori } from "@/lib/layanan";

const TAB = { buka: ["baru", "diproses"], menunggu: ["menunggu_siswa"], selesai: ["selesai"] } as const;

export default async function Antrean({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) redirect("/");
  const { tab: t } = await searchParams;
  const tab = (t && t in TAB ? t : "buka") as keyof typeof TAB;
  const sb = await bkServer();

  const [{ data }, ...jml] = await Promise.all([
    sb.from("tiket_konsultasi").select("id,kategori,status,jalur,ringkasan,terakhir_dari,diperbarui_pada,murid:murid_id(nama,master_murid_id,foto_versi,rombel:rombel_id(nama))")
      .in("status", [...TAB[tab]]).order("diperbarui_pada", { ascending: tab === "selesai" ? false : true }).limit(200),
    ...(Object.keys(TAB) as (keyof typeof TAB)[]).map((k) => sb.from("tiket_konsultasi").select("id", { count: "exact", head: true }).in("status", [...TAB[k]])),
  ]);
  const baris = [...(data ?? [])].sort((a: any, b: any) => (a.jalur === "merah" ? 0 : 1) - (b.jalur === "merah" ? 0 : 1));
  const nama = { buka: "Perlu ditanggapi", menunggu: "Menunggu siswa", selesai: "Selesai" } as const;

  return (
    <>
      <h1>Antrean konsultasi</h1>
      <p>Kasus <strong>merah</strong> selalu di atas dan terlihat oleh semua guru BK. Kasus lain hanya dari rombel yang ditugaskan kepada Anda.</p>
      <nav className="tab-antrean" aria-label="Filter antrean">
        {(Object.keys(TAB) as (keyof typeof TAB)[]).map((k, i) => (
          <Link key={k} href={`/antrean?tab=${k}`} aria-current={k === tab ? "page" : undefined}>{nama[k]} ({jml[i].count ?? 0})</Link>
        ))}
      </nav>
      <table className="tabel">
        <thead><tr><th>Prioritas</th><th>Siswa</th><th>Topik dan ringkasan</th><th>{tab === "selesai" ? "Terakhir" : "Menunggu"}</th><th></th></tr></thead>
        <tbody>
          {baris.length === 0 && <tr><td colSpan={5}>Tidak ada percakapan.</td></tr>}
          {baris.map((r: any) => (
            <tr key={r.id} className={r.jalur === "merah" && r.status !== "selesai" ? "baris-merah" : undefined}>
              <td>{r.jalur === "merah" ? <span className="lencana merah">MERAH</span> : <span className="lencana kuning">Biasa</span>}</td>
              <td><div style={{ display: "flex", alignItems: "center", gap: ".6rem" }}><Avatar jenis="murid" id={r.murid?.master_murid_id} versi={r.murid?.foto_versi} nama={r.murid?.nama ?? ""} ukuran={40} /><div>{r.murid?.nama}<br /><small>{r.murid?.rombel?.nama}</small></div></div></td>
              <td><strong>{KATEGORI[r.kategori as Kategori]?.label}</strong><br /><small>{r.ringkasan}</small></td>
              <td>{lama(r.diperbarui_pada)}{tab === "buka" && r.terakhir_dari === "siswa" ? <><br /><small>belum dibalas</small></> : null}</td>
              <td><Link href={`/antrean/${r.id}`}>Buka</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
