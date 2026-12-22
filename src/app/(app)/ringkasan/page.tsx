import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { Avatar } from "@/app/Avatar";

export default async function Ringkasan() {
  const sesi = await ambilSesi();
  if (!sesi || !(sesi.peran.includes("guru_wali") || sesi.peran.includes("wali_kelas"))) redirect("/");
  const { data } = await (await bkServer()).from("catatan_dibagikan")
    .select("id,ringkasan,saran_tindak_lanjut,siswa_diberitahu,dibuat_pada,murid:murid_id(nama,master_murid_id,foto_versi,rombel:rombel_id(nama))").order("id", { ascending: false }).limit(100);
  const tgl = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  return (
    <>
      <h1>Ringkasan dari guru BK</h1>
      <p>Ringkasan ini dibagikan guru BK kepada Anda agar dapat mendampingi siswa dengan tepat. Isinya <strong>bersifat rahasia</strong>: jangan dibagikan kepada pihak lain dan jangan diteruskan lewat WhatsApp atau media lain.</p>
      {(data ?? []).length === 0 && <p>Belum ada ringkasan.</p>}
      {(data ?? []).map((c: any) => (
        <article key={c.id} className="gelembung" style={{ maxWidth: 760, marginBottom: ".8rem" }}>
          <div><Avatar sebaris jenis="murid" id={c.murid?.master_murid_id} versi={c.murid?.foto_versi} nama={c.murid?.nama ?? ""} ukuran={28} /><strong>{c.murid?.nama}</strong> <small>({c.murid?.rombel?.nama}) · {tgl(c.dibuat_pada)}</small></div>
          <p style={{ margin: ".4rem 0", whiteSpace: "pre-wrap" }}>{c.ringkasan}</p>
          {c.saran_tindak_lanjut && <p style={{ margin: ".3rem 0" }}><strong>Saran tindak lanjut:</strong> {c.saran_tindak_lanjut}</p>}
          {c.siswa_diberitahu && <small>Siswa sudah diberi tahu bahwa ringkasan ini dibagikan.</small>}
        </article>
      ))}
    </>
  );
}
