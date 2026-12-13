import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { tampilWa } from "@/lib/wa";
import { simpanKontak } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);
const f = { padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" } as const;

export default async function KontakWa({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || sesi.peran.includes("siswa")) redirect("/");
  const { ok, e } = await searchParams;
  const sb = await bkServer();
  const admin = sesi.peran.includes("admin");
  const { data: kontak } = await sb.from("kontak_wa").select("user_id,no_wa").eq("school_id", S).limit(1000);
  const peta = new Map((kontak ?? []).map((k: any) => [k.user_id, k.no_wa]));
  const saya = peta.get(sesi.user.id);
  const { data: guru } = admin ? await sb.from("guru").select("nama,user_id").eq("school_id", S).eq("aktif", true).not("user_id", "is", null).order("nama").limit(1000) : { data: [] as any[] };

  return (
    <>
      <h1>Kontak WhatsApp</h1>
      <p>Nomor ini dipakai agar rekan guru dapat mengirim pesan koordinasi kepada Anda lewat WhatsApp langsung dari SIP-BK. Nomor hanya terlihat oleh staf sekolah (guru, kesiswaan, kepala sekolah, admin), tidak oleh siswa.</p>
      {ok && <div className="info">Nomor tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}
      <form action={simpanKontak} className="baris">
        <input type="hidden" name="user" value={sesi.user.id} />
        <label className="kecil">Nomor WhatsApp saya <input name="no" defaultValue={saya ? tampilWa(saya) : ""} placeholder="081234567890" inputMode="tel" required style={f} /></label>
        <button className="tombol tombol-auto" type="submit">Simpan</button>
      </form>

      {admin && (
        <>
          <h2 style={{ marginTop: "2rem" }}>Kontak guru (admin)</h2>
          <p>{(guru ?? []).filter((g: any) => peta.has(g.user_id)).length} dari {(guru ?? []).length} guru bertautan sudah mengisi nomor.</p>
          <table className="tabel">
            <thead><tr><th>Guru</th><th>Nomor WhatsApp</th></tr></thead>
            <tbody>
              {(guru ?? []).map((g: any) => (
                <tr key={g.user_id}><td>{g.nama}</td>
                  <td><form action={simpanKontak} className="baris"><input type="hidden" name="user" value={g.user_id} />
                    <input name="no" defaultValue={peta.get(g.user_id) ? tampilWa(peta.get(g.user_id)) : ""} placeholder="belum diisi" style={f} aria-label={`Nomor ${g.nama}`} />
                    <button className="tombol pelan" type="submit">Simpan</button></form></td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
