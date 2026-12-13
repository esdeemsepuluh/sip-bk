import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { KATEGORI, STATUS_SISWA, type Kategori } from "@/lib/layanan";
import { PanelBantuan } from "./PanelBantuan";

export default async function Konsultasi() {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const sb = await bkServer();
  const { data } = await sb.from("tiket_konsultasi").select("id,kategori,status,jalur,ringkasan,terakhir_dari,diperbarui_pada").order("diperbarui_pada", { ascending: false }).limit(50);
  const tgl = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  return (
    <>
      <h1>Konsultasi saya</h1>
      <p>Ceritakan masalahmu secara tertulis kepada guru BK. Tidak perlu datang dulu. Bila perlu bertemu langsung, guru BK akan mengaturnya bersamamu.</p>
      <Link className="tombol tombol-auto" style={{ display: "inline-block", textDecoration: "none", textAlign: "center" }} href="/konsultasi/baru">Mulai konsultasi baru</Link>
      <div style={{ margin: "1rem 0" }}><PanelBantuan /></div>
      <table className="tabel">
        <thead><tr><th>Topik</th><th>Ringkasan</th><th>Status</th><th>Terakhir</th><th></th></tr></thead>
        <tbody>
          {(data ?? []).length === 0 && <tr><td colSpan={5}>Belum ada percakapan.</td></tr>}
          {(data ?? []).map((t: any) => (
            <tr key={t.id}>
              <td>{KATEGORI[t.kategori as Kategori]?.label}</td><td>{t.ringkasan}</td>
              <td>{t.status === "menunggu_siswa" ? <strong>{STATUS_SISWA[t.status]}</strong> : STATUS_SISWA[t.status]}</td>
              <td>{tgl(t.diperbarui_pada)}</td><td><Link href={`/konsultasi/${t.id}`}>Buka</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
