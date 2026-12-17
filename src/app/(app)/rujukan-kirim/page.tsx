import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { kirimRujukan } from "./actions";
import { KATEGORI_RUJUKAN } from "@/lib/layanan";

const f = { width: "100%", padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" } as const;
const STATUS: Record<string, string> = { terkirim: "Terkirim", diterima: "Diterima guru BK", sedang_ditangani: "Sedang ditangani", selesai: "Selesai" };

export default async function RujukanKirim({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !(sesi.peran.includes("guru_wali") || sesi.peran.includes("wali_kelas"))) redirect("/");
  const { ok, e } = await searchParams;
  const sb = await bkServer();
  const [{ data: siswa }, { data: riwayat }, { data: notifWa }] = await Promise.all([
    sb.from("murid").select("id,nama,rombel:rombel_id(nama)").eq("status", "aktif").order("nama").limit(300),
    sb.from("rujukan").select("id,urgensi,status,tanggapan,dibuat_pada,murid:murid_id(nama)").eq("dari_user", sesi.user.id).order("id", { ascending: false }).limit(30),
    ok ? sb.from("notifikasi").select("id").eq("jenis", "rujukan_terkirim").not("wa_ke", "is", null).order("id", { ascending: false }).limit(1) : Promise.resolve({ data: [] as any[] }),
  ]);
  const tgl = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

  return (
    <>
      <h1>Rujuk ke guru BK</h1>
      <p>Gunakan bila Anda melihat tanda-tanda yang perlu pendampingan guru BK. Guru BK akan memberi kabar status dan tanggapan di sini. Tuliskan pengamatan secukupnya dan jangan mencantumkan hal pribadi yang tidak perlu.</p>
      {ok && (
        <div className="info">Rujukan terkirim ke guru BK.{" "}
          {notifWa?.[0] && <a className="tombol tombol-auto wa" style={{ marginLeft: ".4rem" }} href={`/notifikasi/wa/${notifWa[0].id}`} target="_blank" rel="noopener">Beri tahu guru BK lewat WhatsApp</a>}
        </div>)}
      {e && <div className="galat" role="alert">{e}</div>}

      <form action={kirimRujukan} style={{ maxWidth: 640 }}>
        <div className="bidang"><label htmlFor="murid">Siswa</label>
          <select id="murid" name="murid" required defaultValue="" style={f}>
            <option value="" disabled>Pilih siswa…</option>
            {(siswa ?? []).map((s: any) => <option key={s.id} value={s.id}>{s.nama} ({s.rombel?.nama ?? "-"})</option>)}
          </select></div>
        <fieldset style={{ border: "1px solid var(--garis)", borderRadius: 6, background: "var(--putih)", padding: ".7rem 1rem", marginBottom: "1rem" }}>
          <legend>Yang Anda amati</legend>
          {Object.entries(KATEGORI_RUJUKAN).map(([k, l]) => <label key={k} style={{ display: "block" }}><input type="checkbox" name="kategori" value={k} /> {l}</label>)}
        </fieldset>
        <fieldset style={{ border: "1px solid var(--garis)", borderRadius: 6, background: "var(--putih)", padding: ".7rem 1rem", marginBottom: "1rem" }}>
          <legend>Seberapa mendesak?</legend>
          <label style={{ display: "block" }}><input type="radio" name="urgensi" value="biasa" defaultChecked /> Biasa</label>
          <label style={{ display: "block" }}><input type="radio" name="urgensi" value="segera" /> Segera (mohon ditanggapi dalam beberapa hari)</label>
          <label style={{ display: "block" }}><input type="radio" name="urgensi" value="darurat" /> Darurat (ada tanda bahaya bagi siswa atau orang lain, terlihat semua guru BK)</label>
        </fieldset>
        <div className="bidang"><label htmlFor="alasan">Pengamatan dan alasan merujuk</label>
          <textarea id="alasan" name="alasan" rows={5} required minLength={5} maxLength={2000} style={f} placeholder="Apa yang Anda lihat, sejak kapan, dan apa yang sudah Anda lakukan?" /></div>
        <button className="tombol tombol-auto" type="submit">Kirim rujukan</button>
        <p><small>Bila ada bahaya langsung bagi keselamatan siswa, segera hubungi guru BK atau pihak berwenang, jangan hanya mengandalkan rujukan ini.</small></p>
      </form>

      <h2 style={{ marginTop: "2rem" }}>Rujukan saya</h2>
      <table className="tabel">
        <thead><tr><th>Tanggal</th><th>Siswa</th><th>Status</th><th>Tanggapan guru BK</th></tr></thead>
        <tbody>
          {(riwayat ?? []).length === 0 && <tr><td colSpan={4}>Belum ada.</td></tr>}
          {(riwayat ?? []).map((r: any) => (
            <tr key={r.id}><td>{tgl(r.dibuat_pada)}</td><td>{r.murid?.nama}{r.urgensi === "darurat" && <> <span className="lencana merah">darurat</span></>}</td><td>{STATUS[r.status]}</td><td>{r.tanggapan ?? "-"}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
