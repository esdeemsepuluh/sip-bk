import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkAdmin, masterAuthAdmin } from "@/lib/supabase/admin";
import { semua } from "@/lib/sync/master";
import { sinkronFotoVersi, simpanPengaturan } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);
const NAMA_APP: Record<string, string> = { sipbk: "SIP-BK", simguwa: "SiMGuWa", simeks: "SIMEKS" };

export default async function FotoAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; rombel?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi?.peran.includes("admin")) redirect("/");
  const { ok, e, rombel } = await searchParams;
  const m = masterAuthAdmin().schema("master");
  const admin = bkAdmin();
  const hitung = async (tabel: "murid" | "guru", denganFoto: boolean) => {
    let q = m.from(tabel).select("id", { count: "exact", head: true }).eq("status", "aktif");
    if (denganFoto) q = q.not("foto_path", "is", null);
    return (await q).count ?? 0;
  };
  const [mTot, mFoto, gTot, gFoto, { data: pengaturan }, bkMurid, { count: bkTampil }] = await Promise.all([
    hitung("murid", false), hitung("murid", true), hitung("guru", false), hitung("guru", true),
    m.from("pengaturan_foto").select("*"),
    semua(admin, "murid", "id,nama,nisn,foto_versi,rombel_id,rombel:rombel_id(nama)", (q) => q.eq("school_id", S).eq("status", "aktif")),
    admin.from("murid").select("id", { count: "exact", head: true }).eq("school_id", S).eq("status", "aktif").gt("foto_versi", 0),
  ]);
  const set = new Map((pengaturan ?? []).map((p: any) => [p.aplikasi, p]));

  // Rekap per rombel: yang belum punya foto
  const per = new Map<string, { id: number; nama: string; total: number; belum: number }>();
  for (const x of bkMurid as any[]) {
    const nama = x.rombel?.nama ?? "(tanpa rombel)", k = String(x.rombel_id ?? 0);
    const r = per.get(k) ?? { id: x.rombel_id ?? 0, nama, total: 0, belum: 0 };
    r.total++; if (!(x.foto_versi > 0)) r.belum++;
    per.set(k, r);
  }
  const rekap = [...per.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id", { numeric: true }));
  const daftarBelum = rombel ? (bkMurid as any[]).filter((x) => String(x.rombel_id ?? 0) === rombel && !(x.foto_versi > 0)).sort((a, b) => a.nama.localeCompare(b.nama)) : [];
  const persen = mTot ? Math.round((mFoto / mTot) * 100) : 0;
  const selisih = mFoto !== (bkTampil ?? 0);

  return (
    <>
      <h1>Foto pengguna</h1>
      {ok && <div className="info">{ok}</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      <section style={{ display: "grid", gap: ".8rem", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", marginBottom: "1.2rem" }}>
        <div style={{ background: "var(--putih)", border: "1px solid var(--garis)", borderRadius: 12, padding: ".8rem 1rem" }}><strong style={{ fontSize: "1.6rem" }}>{mFoto}/{mTot}</strong><br />murid aktif sudah punya foto ({persen}%)</div>
        <div style={{ background: "var(--putih)", border: "1px solid var(--garis)", borderRadius: 12, padding: ".8rem 1rem" }}><strong style={{ fontSize: "1.6rem" }}>{gFoto}/{gTot}</strong><br />guru aktif sudah punya foto</div>
        <div style={{ background: "var(--putih)", border: "1px solid var(--garis)", borderRadius: 12, padding: ".8rem 1rem" }}><strong style={{ fontSize: "1.6rem" }}>{bkTampil ?? 0}</strong><br />murid yang fotonya tampil di SIP-BK</div>
      </section>

      <div style={{ display: "flex", gap: ".6rem", flexWrap: "wrap", alignItems: "center", margin: "1rem 0" }}>
        <Link href="/foto-admin/massal" className="tombol" style={{ width: "auto" }}>Unggah foto massal</Link>
        <form action={sinkronFotoVersi}><button className="tombol" style={{ width: "auto", background: "#6b6a8c" }} type="submit">Sinkron foto dari Data Induk</button></form>
      </div>
      {selisih && <p className="kecil-teks">Jumlah foto di Data Induk ({mFoto}) berbeda dengan yang tampil di SIP-BK ({bkTampil ?? 0}). Tekan "Sinkron foto dari Data Induk" bila foto diunggah dari aplikasi lain atau data murid baru disinkron.</p>}

      <h2 style={{ marginTop: "1.6rem" }}>Pengaturan per aplikasi</h2>
      <form action={simpanPengaturan}>
        <table className="tabel">
          <thead><tr><th>Aplikasi</th><th>Sumber foto</th><th>Wajib unggah murid</th><th>Wajib unggah guru</th><th>Murid boleh ganti</th><th>Guru boleh ganti</th></tr></thead>
          <tbody>
            {Object.keys(NAMA_APP).map((a) => {
              const p: any = set.get(a) ?? {};
              return (
                <tr key={a}>
                  <td><strong>{NAMA_APP[a]}</strong></td>
                  <td>Foto induk <small>(salin ke lokal: belum tersedia)</small></td>
                  <td><input type="checkbox" name={`wm_${a}`} defaultChecked={!!p.wajib_murid} /></td>
                  <td><input type="checkbox" name={`wg_${a}`} defaultChecked={!!p.wajib_guru} /></td>
                  <td><input type="checkbox" name={`bm_${a}`} defaultChecked={p.murid_boleh_ganti ?? true} /></td>
                  <td><input type="checkbox" name={`bg_${a}`} defaultChecked={p.guru_boleh_ganti ?? true} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="kecil-teks">Aplikasi yang modul fotonya belum terpasang mengabaikan pengaturan "wajib" sampai modulnya dipasang.</p>
        <button className="tombol" style={{ width: "auto" }} type="submit">Simpan pengaturan</button>
      </form>

      <h2 style={{ marginTop: "1.6rem" }}>Murid yang belum punya foto, per rombel</h2>
      <table className="tabel">
        <thead><tr><th>Rombel</th><th>Siswa</th><th>Belum foto</th><th></th></tr></thead>
        <tbody>
          {rekap.map((r) => (
            <tr key={r.id}><td>{r.nama}</td><td>{r.total}</td><td><strong style={{ color: r.belum ? "var(--merah)" : undefined }}>{r.belum}</strong></td>
              <td>{r.belum > 0 && <Link href={`/foto-admin?rombel=${r.id}`}>Lihat daftar</Link>}</td></tr>
          ))}
        </tbody>
      </table>
      {rombel && (
        <section style={{ marginTop: "1rem" }}>
          <h3>Belum punya foto ({daftarBelum.length})</h3>
          <table className="tabel"><thead><tr><th>Nama</th><th>NISN (nama berkas)</th></tr></thead>
            <tbody>{daftarBelum.map((x: any) => <tr key={x.id}><td>{x.nama}</td><td>{x.nisn}</td></tr>)}</tbody></table>
        </section>
      )}
    </>
  );
}
