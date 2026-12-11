import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { ajukanKeberatan } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);

export default async function PoinSaya({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const { ok, e } = await searchParams;
  const sb = await bkServer();
  const { data: m } = await sb.from("murid").select("id,nama").eq("user_id", sesi.user.id).maybeSingle();
  if (!m) return <p>Data siswa Anda belum tersedia. Hubungi guru BK.</p>;

  const [{ data: poin }, { data: daftar }, { data: tahap }, { data: sanksi }, { data: ps }] = await Promise.all([
    sb.from("v_poin_murid").select("total_poin").eq("murid_id", m.id).maybeSingle(),
    sb.from("pelanggaran_murid").select("id,tanggal,poin,status,alasan_keberatan,tt:tata_tertib_id(kode,uraian)").eq("murid_id", m.id).order("tanggal", { ascending: false }).limit(100),
    sb.from("tahap_sanksi").select("poin_min,nama_tahap").eq("school_id", S).order("poin_min"),
    sb.from("sanksi_murid").select("status,tahap:tahap_id(nama_tahap)").eq("murid_id", m.id).neq("status", "dibatalkan"),
    sb.from("pengaturan_sekolah").select("tahun_ajaran_aktif").eq("school_id", S).maybeSingle(),
  ]);
  const total = Number(poin?.total_poin ?? 0);
  const berikut = (tahap ?? []).find((t: any) => t.poin_min > total);

  return (
    <>
      <h1>Poin dan tata tertib</h1>
      <p>Tahun ajaran {ps?.tahun_ajaran_aktif}. Poin diputihkan tiap tahun ajaran, kecuali pelanggaran berat tertentu.</p>
      {ok && <div className="info">Keberatan terkirim. Kesiswaan akan meninjaunya.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      <div className="daftar-modul" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
        <li><p>Total poin saat ini</p><strong style={{ fontSize: "2rem", fontFamily: "var(--f-judul)" }}>{total}</strong></li>
        <li><p>Ambang berikutnya</p><strong>{berikut ? `${berikut.poin_min} poin: ${berikut.nama_tahap}` : "Tidak ada"}</strong></li>
      </div>
      {(sanksi ?? []).length > 0 && (
        <p style={{ marginTop: "1rem" }}>Tahap yang tercatat: {(sanksi ?? []).map((s: any) => `${s.tahap?.nama_tahap} (${s.status})`).join(", ")}. Bila ada pertanyaan, temui guru BK atau wali kelasmu.</p>
      )}

      <h2 style={{ marginTop: "2rem" }}>Riwayat pelanggaran</h2>
      <table className="tabel">
        <thead><tr><th>Tanggal</th><th>Pelanggaran</th><th>Poin</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {(daftar ?? []).length === 0 && <tr><td colSpan={5}>Belum ada pelanggaran tercatat.</td></tr>}
          {(daftar ?? []).map((p: any) => (
            <tr key={p.id}>
              <td>{p.tanggal}</td><td>{p.tt?.uraian}</td><td>{p.poin}</td>
              <td>{p.status === "ditinjau" ? "Keberatan ditinjau" : p.status === "dibatalkan" ? "Dibatalkan" : "Tercatat"}</td>
              <td>{p.status === "aktif" && (
                <details><summary>Ajukan keberatan</summary>
                  <form action={ajukanKeberatan} className="baris" style={{ marginTop: ".5rem" }}>
                    <input type="hidden" name="id" value={p.id} />
                    <input name="alasan" required minLength={5} placeholder="Alasan keberatan" aria-label="Alasan keberatan" style={{ padding: ".4rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
                    <button className="tombol pelan" type="submit">Kirim</button>
                  </form></details>)}
                {p.status === "ditinjau" && <small>{p.alasan_keberatan}</small>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
