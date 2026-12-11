import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { unggahKop, hapusKop, simpanPengaturan } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);
const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const f = { padding: ".5rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit", width: "100%" } as const;

export default async function PengaturanSurat({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !(sesi.peran.includes("kesiswaan") || sesi.peran.includes("admin"))) redirect("/");
  const { ok, e } = await searchParams;
  const { data: p } = await (await bkServer()).from("pengaturan_surat").select("*").eq("school_id", S).maybeSingle();
  if (!p) return <div className="galat">Pengaturan surat belum ada. Jalankan bk_tahap2d_surat.sql dan bk_tahap2e_pengaturan_surat.sql.</div>;

  const sekarang = new Date();
  const contohNomor = [p.kode_arsip || null, "1", p.singkatan, ROMAWI[sekarang.getMonth()], sekarang.getFullYear()].filter(Boolean).join("/");
  const Fld = ({ n, l, w = "100%" }: { n: string; l: string; w?: string }) => (
    <div className="bidang" style={{ width: w, margin: 0 }}><label htmlFor={n}>{l}</label><input id={n} name={n} defaultValue={p[n] ?? ""} style={f} /></div>
  );

  return (
    <>
      <h1>Pengaturan surat</h1>
      <p>Kop dan data penandatangan yang tercetak pada surat peringatan dan surat pemanggilan orang tua. Perubahan berlaku untuk surat yang diterbitkan berikutnya; surat yang sudah terbit tidak berubah isinya.</p>
      {ok && <div className="info">Perubahan tersimpan.</div>}
      {e && <div className="galat" role="alert">{e}</div>}

      <h2 style={{ marginTop: "1.5rem" }}>Kop surat</h2>
      {p.kop_gambar ? (
        <>
          <div style={{ background: "#fff", border: "1px solid var(--garis)", padding: ".6rem", maxWidth: 760 }}>
            <img src={p.kop_gambar} alt="Kop surat saat ini" style={{ width: "100%", height: "auto", display: "block" }} />
          </div>
          <p><small>Ukuran gambar {p.kop_lebar} × {p.kop_tinggi} px{p.kop_diubah_pada ? `, diunggah ${new Date(p.kop_diubah_pada).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}` : ""}.
            {p.kop_lebar < 1200 && <strong style={{ color: "var(--kuning)" }}> Resolusi rendah: cetak di kertas F4 akan kurang tajam. Sebaiknya ekspor ulang kop dengan lebar 1600 px atau lebih.</strong>}</small></p>
        </>
      ) : (
        <div style={{ background: "#fff", border: "1px solid var(--garis)", padding: ".8rem", maxWidth: 760, textAlign: "center" }}>
          <div>{p.kop_1}</div><div>{p.kop_2}</div><strong>{p.kop_3}</strong>
          <div style={{ fontSize: ".8rem" }}>{p.alamat}</div><div style={{ fontSize: ".8rem" }}>{p.kontak}</div>
          <small style={{ color: "var(--abu)" }}>(kop teks cadangan: belum ada gambar kop yang diunggah)</small>
        </div>
      )}
      <form action={unggahKop} className="baris" style={{ marginTop: ".8rem" }}>
        <input type="file" name="kop" accept="image/png,image/jpeg" required aria-label="Berkas gambar kop" />
        <button className="tombol tombol-auto" type="submit">{p.kop_gambar ? "Ganti gambar kop" : "Unggah gambar kop"}</button>
      </form>
      {p.kop_gambar && <form action={hapusKop} style={{ marginTop: ".5rem" }}><button className="tombol pelan" type="submit">Hapus gambar (pakai kop teks)</button></form>}
      <p><small>Format PNG atau JPEG, maksimal 2 MB, bentuk melebar (seperti kop surat). Disarankan lebar 1600 px atau lebih dan latar putih agar cetak tajam. Gambar kop memuat logo dan garis pembatas sendiri.</small></p>

      <form action={simpanPengaturan}>
        <h2 style={{ marginTop: "2rem" }}>Penandatangan dan sekolah</h2>
        <div className="baris" style={{ alignItems: "flex-start" }}>
          <Fld n="nama_sekolah" l="Nama sekolah" w="18rem" /><Fld n="kota" l="Kota (tempat surat)" w="10rem" />
        </div>
        <div className="baris" style={{ alignItems: "flex-start", marginTop: ".6rem" }}>
          <Fld n="kepala_jabatan" l="Jabatan penandatangan surat peringatan" w="18rem" />
          <Fld n="kepala_nama" l="Nama kepala sekolah" w="16rem" /><Fld n="kepala_nip" l="NIP" w="14rem" />
        </div>
        <h2 style={{ marginTop: "2rem" }}>Nomor surat dan pertemuan</h2>
        <div className="baris" style={{ alignItems: "flex-start" }}>
          <Fld n="kode_arsip" l="Kode klasifikasi arsip (boleh kosong)" w="16rem" /><Fld n="singkatan" l="Singkatan sekolah pada nomor" w="12rem" />
          <Fld n="tempat_default" l="Tempat pertemuan (awal)" w="20rem" />
        </div>
        <p>Contoh nomor surat: <strong>{contohNomor}</strong>. Nomor urut otomatis per tahun.</p>
        <h2 style={{ marginTop: "2rem" }}>Kop teks cadangan</h2>
        <p><small>Dipakai hanya bila gambar kop belum diunggah atau dihapus.</small></p>
        <div style={{ display: "grid", gap: ".6rem", maxWidth: 760 }}>
          <Fld n="kop_1" l="Baris 1" /><Fld n="kop_2" l="Baris 2" /><Fld n="kop_3" l="Baris 3 (nama sekolah)" /><Fld n="alamat" l="Alamat" /><Fld n="kontak" l="Telepon, laman, pos-el" />
        </div>
        <button className="tombol tombol-auto" style={{ marginTop: "1.2rem" }} type="submit">Simpan pengaturan</button>
      </form>
    </>
  );
}
