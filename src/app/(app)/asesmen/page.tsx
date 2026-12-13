import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";

export default async function AsesmenSaya() {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const sb = await bkServer();
  const hari = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const [{ data: pen }, { data: hasil }] = await Promise.all([
    sb.from("asesmen_penugasan").select("id,mulai,selesai,aktif,instrumen:instrumen_id(judul,deskripsi)").order("selesai", { ascending: false }).limit(50),
    sb.from("asesmen_hasil").select("id,penugasan_id,selesai_pada").limit(100),
  ]);
  const selesai = new Map((hasil ?? []).map((h: any) => [h.penugasan_id, h.id]));
  const tgl = (d: string) => new Date(d + "T00:00:00+07:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
  const terbuka = (pen ?? []).filter((p: any) => p.aktif && p.mulai <= hari && p.selesai >= hari && !selesai.has(p.id));
  const sudah = (pen ?? []).filter((p: any) => selesai.has(p.id));
  return (
    <>
      <h1>Asesmen saya</h1>
      <p>Angket singkat untuk mengenal diri: minat, cara belajar, dan kebutuhanmu. Bukan ujian dan tidak ada jawaban benar atau salah.</p>
      <h2>Perlu diisi</h2>
      {terbuka.length === 0 && <p>Tidak ada asesmen yang perlu diisi saat ini.</p>}
      <ul className="daftar-modul">
        {terbuka.map((p: any) => (
          <li key={p.id}><Link href={`/asesmen/${p.id}`}>{p.instrumen?.judul}</Link><p>{p.instrumen?.deskripsi}</p><p><small>Sampai {tgl(p.selesai)}</small></p></li>
        ))}
      </ul>
      <h2 style={{ marginTop: "2rem" }}>Sudah kuisi</h2>
      {sudah.length === 0 && <p>Belum ada.</p>}
      <ul>{sudah.map((p: any) => <li key={p.id}><Link href={`/asesmen/hasil/${selesai.get(p.id)}`}>{p.instrumen?.judul}</Link></li>)}</ul>
    </>
  );
}
