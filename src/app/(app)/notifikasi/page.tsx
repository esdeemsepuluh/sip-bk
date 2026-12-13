import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { tandaiSemua } from "./actions";

export default async function Notifikasi({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  const { e } = await searchParams;
  const sb = await bkServer();
  const [{ data }, { data: sayaWa }] = await Promise.all([
    sb.from("notifikasi").select("id,judul,isi,tautan,wa_ke,wa_pesan,dibuat_pada,dibaca_pada,wa_dikirim_pada").order("id", { ascending: false }).limit(60),
    sb.from("kontak_wa").select("no_wa").eq("user_id", sesi.user.id).maybeSingle(),
  ]);
  const staf = !sesi.peran.includes("siswa");
  const waktu = (d: string) => new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const belum = (data ?? []).filter((n: any) => !n.dibaca_pada).length;

  const ids = [...new Set((data ?? []).map((n: any) => n.wa_ke).filter(Boolean))];
  const { data: gr } = ids.length ? await sb.from("guru").select("user_id,nama").in("user_id", ids) : { data: [] as any[] };
  const nama = new Map((gr ?? []).map((g: any) => [g.user_id, g.nama]));

  return (
    <>
      <h1>Notifikasi</h1>
      {e === "no_wa" && <div className="galat" role="alert">Nomor WhatsApp penerima belum diisi. Minta yang bersangkutan mengisinya di menu Kontak WhatsApp, atau hubungi lewat telepon.</div>}
      {staf && !sayaWa && <div className="info">Nomor WhatsApp Anda belum diisi. <Link href="/kontak-wa">Isi sekarang</Link> agar rekan dapat menghubungi Anda lebih cepat.</div>}
      {belum > 0 && <form action={tandaiSemua}><button className="tombol pelan" type="submit">Tandai semua sudah dibaca</button></form>}
      <ul className="notif">
        {(data ?? []).length === 0 && <li>Belum ada notifikasi.</li>}
        {(data ?? []).map((n: any) => (
          <li key={n.id} className={n.dibaca_pada ? "" : "baru"}>
            <div><strong>{n.judul}</strong> <small>{waktu(n.dibuat_pada)}</small></div>
            <div>{n.isi}</div>
            <div className="baris" style={{ marginTop: ".4rem" }}>
              {n.tautan && <Link className="tombol pelan" style={{ textDecoration: "none" }} href={`/notifikasi/buka/${n.id}`}>Buka</Link>}
              {staf && n.wa_ke && (
                <a className="tombol tombol-auto wa" href={`/notifikasi/wa/${n.id}`} target="_blank" rel="noopener">
                  {n.wa_dikirim_pada ? "Kirim lagi lewat WhatsApp" : "Kirim lewat WhatsApp"} ke {nama.get(n.wa_ke) ?? "rekan"}
                </a>)}
            </div>
          </li>
        ))}
      </ul>
      {staf && <p><small>Tombol WhatsApp membuka aplikasi atau WhatsApp Web dengan draf pesan. Anda yang menekan kirim, dan draf boleh diubah. Draf tidak memuat isi konsultasi.</small></p>}
    </>
  );
}
