import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";
import { NAMA_JENIS, tglPanjang, type JenisSurat } from "@/lib/surat";

export default async function DaftarSurat() {
  const sesi = await ambilSesi();
  if (!sesi || !["kesiswaan", "admin", "guru_bk", "wali_kelas"].some((p) => sesi.peran.includes(p as any))) redirect("/");
  const sb = await bkServer();
  const { data } = await sb.from("surat_keluar").select("id,nomor,jenis,tanggal_surat,status,murid:murid_id(nama,master_murid_id,foto_versi)").order("id", { ascending: false }).limit(100);
  return (
    <>
      <h1>Surat peringatan dan panggilan</h1>
      <p>Surat peringatan (SP I-III) dibuat dari halaman <Link href="/sanksi">Sanksi dan keberatan</Link>. Surat pemanggilan orang tua bisa dibuat langsung di sini.</p>
      <Link className="tombol tombol-auto" style={{ display: "inline-block", textDecoration: "none", textAlign: "center" }} href="/surat/baru">Buat surat pemanggilan orang tua</Link>
      <table className="tabel" style={{ marginTop: "1.5rem" }}>
        <thead><tr><th>Nomor</th><th>Jenis</th><th>Siswa</th><th>Tanggal</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {(data ?? []).length === 0 && <tr><td colSpan={6}>Belum ada surat.</td></tr>}
          {(data ?? []).map((s: any) => (
            <tr key={s.id}><td>{s.nomor}</td><td>{NAMA_JENIS[s.jenis as JenisSurat]}</td><td><Avatar sebaris jenis="murid" id={s.murid?.master_murid_id} versi={s.murid?.foto_versi} nama={s.murid?.nama ?? ""} ukuran={24} />{s.murid?.nama}</td><td>{tglPanjang(s.tanggal_surat)}</td><td>{s.status}</td>
              <td><Link href={`/surat/${s.id}`}>Buka / cetak</Link></td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
