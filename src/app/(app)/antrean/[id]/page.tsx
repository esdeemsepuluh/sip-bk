import { notFound, redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { bkAdmin } from "@/lib/supabase/admin";
import { Avatar } from "@/app/Avatar";
import { KATEGORI, STATUS_SISWA, type Kategori } from "@/lib/layanan";
import { balas, simpanKeputusan, ubahJalur, simpanCatatan, bagikanRingkasan } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);
const f = { width: "100%", padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" } as const;

export default async function BukaPercakapan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) redirect("/");
  const { id } = await params;
  const { ok, e } = await searchParams;
  const sb = await bkServer();
  const [{ data: t }, { data: pesan }, { data: catatan }] = await Promise.all([
    sb.from("tiket_konsultasi").select("*,murid:murid_id(nama,nisn,master_murid_id,foto_versi,rombel:rombel_id(nama))").eq("id", Number(id)).maybeSingle(),
    sb.from("pesan_tiket").select("id,pengirim,isi,dibuat_pada").eq("tiket_id", Number(id)).order("id").limit(500),
    sb.from("catatan_bk").select("id,identifikasi,tindakan,tindak_lanjut,isi_rahasia,dibuat_pada,dibuat_oleh").eq("tiket_id", Number(id)).order("id").limit(100),
  ]);
  if (!t) notFound();
  // Jejak akses: setiap pembukaan percakapan siswa oleh guru BK dicatat di audit log
  await bkAdmin().from("audit_log").insert({ school_id: S, user_id: sesi.user.id, aksi: "buka percakapan konsultasi", tabel: "tiket_konsultasi", rekaman_id: String(t!.id) });

  const ids = [...new Set((pesan ?? []).map((p: any) => p.pengirim))].filter((u) => u !== sesi.user.id);
  const { data: gr } = ids.length ? await sb.from("guru").select("user_id,nama,master_guru_id,foto_versi").in("user_id", ids) : { data: [] as any[] };
  const namaGuru = new Map((gr ?? []).map((g: any) => [g.user_id, g.nama]));
  const fotoGuru = new Map((gr ?? []).map((g: any) => [g.user_id, g]));
  const m: any = (t as any).murid;
  const adm = bkAdmin();
  const { data: mr } = await adm.from("murid").select("id,rombel_id").eq("id", t!.murid_id).maybeSingle();
  const [{ data: gw }, { data: wk }] = await Promise.all([
    adm.from("guru_wali_murid").select("guru:guru_id(user_id,nama)").eq("murid_id", t!.murid_id),
    mr?.rombel_id ? adm.from("rombel").select("guru:wali_kelas_guru_id(user_id,nama)").eq("id", mr.rombel_id).maybeSingle() : Promise.resolve({ data: null as any }),
  ]);
  const kandidat: { user_id: string; nama: string; peran: string }[] = [];
  (gw ?? []).forEach((x: any) => x.guru?.user_id && kandidat.push({ user_id: x.guru.user_id, nama: x.guru.nama, peran: "guru wali" }));
  if ((wk as any)?.guru?.user_id) kandidat.push({ user_id: (wk as any).guru.user_id, nama: (wk as any).guru.nama, peran: "wali kelas" });
  const waktu = (d: string) => new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const merah = t!.jalur === "merah";

  return (
    <>
      <h1 style={{ display: "flex", alignItems: "center", gap: ".6rem" }}><Avatar jenis="murid" id={m?.master_murid_id} versi={m?.foto_versi} nama={m?.nama ?? ""} ukuran={56} /><span>{m?.nama} <small style={{ fontWeight: 400, fontSize: "1rem" }}>· {m?.rombel?.nama}</small></span></h1>
      <p>
        {merah ? <span className="lencana merah">PRIORITAS (MERAH)</span> : <span className="lencana kuning">Biasa</span>}
        <span className="lencana">{KATEGORI[t!.kategori as Kategori]?.label}</span>
        <span className="lencana">{STATUS_SISWA[t!.status]}</span>
      </p>
      {ok && <div className="info">Tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      {merah && t!.status !== "selesai" && (
        <section className="panduan" aria-label="Panduan kasus prioritas">
          <strong>Kasus prioritas.</strong> Baca seluruh pesan dengan teliti. Langkah yang lazim:
          <ul>
            <li>Pastikan keselamatan siswa saat ini. Hubungi dan temui siswa secepatnya bila ada tanda bahaya.</li>
            <li>Libatkan wali kelas, orang tua/wali, atau pihak berwenang sesuai prosedur sekolah. Bila terkait kekerasan, teruskan ke Tim Pencegahan dan Penanganan Kekerasan (TPPK) sekolah.</li>
            <li>Pertimbangkan rujukan ke tenaga profesional (puskesmas, psikolog, atau dokter) bila diperlukan.</li>
            <li>Catat tindakan Anda pada Catatan layanan di bawah.</li>
          </ul>
          <small>Ini pengingat umum dan tidak menggantikan prosedur resmi sekolah serta penilaian profesional Anda.</small>
        </section>
      )}

      <div className="percakapan" style={{ maxWidth: 760 }}>
        {(pesan ?? []).map((p: any) => {
          const dariGuru = namaGuru.has(p.pengirim) || p.pengirim === sesi.user.id;
          return (
            <div key={p.id} className={dariGuru ? "gelembung saya" : "gelembung guru"}>
              <small>{dariGuru ? (p.pengirim === sesi.user.id ? null : <Avatar sebaris jenis="guru" id={fotoGuru.get(p.pengirim)?.master_guru_id} versi={fotoGuru.get(p.pengirim)?.foto_versi} nama={namaGuru.get(p.pengirim) ?? ""} ukuran={22} />) : <Avatar sebaris jenis="murid" id={m?.master_murid_id} versi={m?.foto_versi} nama={m?.nama ?? ""} ukuran={22} />}{dariGuru ? (p.pengirim === sesi.user.id ? "Anda" : namaGuru.get(p.pengirim)) : m?.nama} · {waktu(p.dibuat_pada)}</small>
              <div style={{ whiteSpace: "pre-wrap" }}>{p.isi}</div>
            </div>
          );
        })}
      </div>

      <form action={balas} style={{ maxWidth: 760, marginTop: "1rem" }}>
        <input type="hidden" name="id" value={t!.id} />
        <label htmlFor="isi" className="kecil">Balasan untuk siswa</label>
        <textarea id="isi" name="isi" rows={4} required maxLength={3000} style={{ ...f, marginTop: ".3rem" }} />
        <button className="tombol tombol-auto" style={{ marginTop: ".5rem" }} type="submit">Kirim balasan</button>
      </form>

      <h2 style={{ marginTop: "2rem" }}>Keputusan layanan</h2>
      <form action={simpanKeputusan} style={{ maxWidth: 760 }}>
        <input type="hidden" name="id" value={t!.id} />
        <select name="keputusan" required defaultValue={t!.keputusan ?? ""} style={f} aria-label="Keputusan layanan">
          <option value="" disabled>Pilih keputusan…</option>
          <option value="lanjut_daring">Lanjut konsultasi daring</option>
          <option value="tatap_muka">Sarankan pertemuan tatap muka</option>
          <option value="selesai_daring">Cukup selesai secara daring</option>
        </select>
        <div className="baris" style={{ marginTop: ".6rem" }}>
          <label className="kecil">Tanggal <input type="date" name="tanggal" /></label>
          <label className="kecil">Jam <input type="time" name="waktu" defaultValue="09:00" /></label>
          <input name="tempat" defaultValue={t!.tempat_tatap_muka ?? "Ruang BK"} style={{ ...f, width: "14rem" }} aria-label="Tempat pertemuan" />
        </div>
        <small>Tanggal, jam, dan tempat dipakai hanya bila memilih tatap muka, dan tampil di layar siswa.</small>
        <div className="baris" style={{ marginTop: ".6rem" }}>
          <button className="tombol pelan" name="aksi" value="simpan" type="submit">Simpan keputusan</button>
          {t!.status !== "selesai" && <button className="tombol tombol-auto" name="aksi" value="selesai" type="submit">Simpan dan tandai selesai</button>}
        </div>
      </form>

      <h2 style={{ marginTop: "2rem" }}>Tingkat prioritas</h2>
      <form action={ubahJalur} className="baris">
        <input type="hidden" name="id" value={t!.id} />
        {merah ? (
          <>
            <label className="kecil"><input type="checkbox" name="yakin" /> Saya sudah membaca dan menilai kasus ini tidak lagi memerlukan prioritas</label>
            <button className="tombol pelan" name="ke" value="kuning" type="submit">Turunkan ke biasa</button>
          </>
        ) : <button className="tombol pelan" name="ke" value="merah" type="submit">Naikkan menjadi prioritas (merah)</button>}
      </form>

      <h2 style={{ marginTop: "2rem" }}>Bagikan ringkasan (Level 2)</h2>
      <p style={{ maxWidth: 760 }}>Bagikan hanya ringkasan dan saran tindak lanjut agar guru wali atau wali kelas dapat mendampingi, <strong>tanpa kutipan curhat</strong>. Idealnya siswa diberi tahu lebih dulu.</p>
      {kandidat.length === 0 ? <p><small>Belum ada guru wali atau wali kelas yang akunnya terhubung untuk siswa ini.</small></p> : (
        <form action={bagikanRingkasan} style={{ maxWidth: 760 }}>
          <input type="hidden" name="id" value={t!.id} />
          <fieldset style={{ border: "1px solid var(--garis)", borderRadius: 6, background: "var(--putih)", padding: ".6rem 1rem", marginBottom: ".8rem" }}>
            <legend>Penerima</legend>
            {kandidat.map((k) => <label key={k.user_id} style={{ display: "block" }}><input type="checkbox" name="penerima" value={k.user_id} /> {k.nama} <small>({k.peran})</small></label>)}
          </fieldset>
          <div className="bidang"><label htmlFor="ringkasan">Ringkasan masalah</label><textarea id="ringkasan" name="ringkasan" rows={3} maxLength={1500} style={f} placeholder="Contoh: Siswa sedang ada kendala di rumah. Mohon didampingi dan dipantau kehadirannya." /></div>
          <div className="bidang"><label htmlFor="saran">Saran tindak lanjut</label><textarea id="saran" name="saran" rows={2} style={f} /></div>
          <label style={{ display: "block" }}><input type="checkbox" name="diberitahu" /> Siswa sudah diberi tahu bahwa ringkasan ini dibagikan</label>
          <label style={{ display: "block", margin: ".3rem 0 .8rem" }}><input type="checkbox" name="tanpa_kutipan" /> Saya memastikan ringkasan tidak memuat kutipan curhat atau detail pribadi yang tidak perlu</label>
          <button className="tombol tombol-auto" type="submit">Bagikan ringkasan</button>
        </form>)}

      <h2 style={{ marginTop: "2rem" }}>Catatan layanan <small style={{ fontWeight: 400, fontSize: ".9rem" }}>(rahasia, hanya guru BK)</small></h2>
      {(catatan ?? []).map((c: any) => (
        <div key={c.id} className="gelembung" style={{ maxWidth: 760, marginBottom: ".5rem" }}>
          <small>{waktu(c.dibuat_pada)}</small>
          {c.identifikasi && <div><strong>Identifikasi:</strong> {c.identifikasi}</div>}
          {c.tindakan && <div><strong>Tindakan:</strong> {c.tindakan}</div>}
          {c.tindak_lanjut && <div><strong>Tindak lanjut:</strong> {c.tindak_lanjut}</div>}
          {c.isi_rahasia && <div><strong>Catatan rahasia:</strong> {c.isi_rahasia}</div>}
        </div>
      ))}
      <form action={simpanCatatan} style={{ maxWidth: 760 }}>
        <input type="hidden" name="id" value={t!.id} />
        {[["identifikasi", "Identifikasi masalah"], ["tindakan", "Tindakan yang dilakukan"], ["tindak_lanjut", "Rencana tindak lanjut"], ["isi_rahasia", "Catatan rahasia (tidak dibagikan ke siapa pun)"]].map(([n, l]) => (
          <div className="bidang" key={n}><label htmlFor={n}>{l}</label><textarea id={n} name={n} rows={2} style={f} /></div>
        ))}
        <button className="tombol tombol-auto" type="submit">Simpan catatan</button>
      </form>
    </>
  );
}
