import fs from "fs";
import path from "path";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { bkServer } from "@/lib/supabase/server";
import { susunIsi, hariTgl, jam, tglPanjang, type IsiSurat, type JenisSurat } from "@/lib/surat";
import { TombolCetak } from "./TombolCetak";
import { batalkanSurat } from "./actions";

const S = Number(process.env.SCHOOL_ID ?? 1);
const ada = (n: string) => fs.existsSync(path.join(process.cwd(), "public", "kop", n));

export default async function CetakSurat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await bkServer();
  const [{ data: s }, { data: p }] = await Promise.all([
    sb.from("surat_keluar").select("*").eq("id", Number(id)).maybeSingle(),
    sb.from("pengaturan_surat").select("*").eq("school_id", S).maybeSingle(),
  ]);
  if (!s || !p) notFound();
  const jenis = s!.jenis as JenisSurat;
  const isi = s!.isi as IsiSurat;
  const t = susunIsi(jenis, isi);

  const h = await headers();
  const base = process.env.NEXT_PUBLIC_APP_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const url = `${base}/verifikasi/${s!.kode_verifikasi}`;
  const qr = await QRCode.toDataURL(url, { margin: 0, width: 150 });
  const kiri = ada("logo-kiri.png"), kanan = ada("logo-kanan.png");

  return (
    <>
      <div className="tanpa-cetak" style={{ marginBottom: "1rem" }}>
        <TombolCetak />{" "}
        {s!.status === "terbit" && (
          <form action={batalkanSurat} style={{ display: "inline" }}>
            <input type="hidden" name="id" value={s!.id} />
            <button className="tombol pelan" type="submit">Batalkan surat</button>
          </form>)}
        <p><small>Di jendela cetak pilih ukuran kertas F4/Legal, margin default, dan matikan "Header dan footer". Kop diatur di menu Pengaturan surat.</small></p>
      </div>

      <article className="kertas">
        {s!.status === "dibatalkan" && <div className="tera">DIBATALKAN</div>}
        {p!.kop_gambar ? (
          <img className="kop-gambar" src={p!.kop_gambar} alt={p!.nama_sekolah} />
        ) : (
          <header className="kop">
            {kiri ? <img src="/kop/logo-kiri.png" alt="" /> : <span />}
            <div>
              <div>{p!.kop_1}</div><div>{p!.kop_2}</div><strong>{p!.kop_3}</strong>
              <small>{p!.alamat}</small><small>{p!.kontak}</small>
            </div>
            {kanan ? <img src="/kop/logo-kanan.png" alt="" /> : <span />}
          </header>
        )}

        <p style={{ textAlign: "right" }}>{p!.kota}, {tglPanjang(s!.tanggal_surat)}</p>
        <table className="kepala-surat"><tbody>
          <tr><td>Nomor</td><td>:</td><td>{s!.nomor}</td></tr>
          <tr><td>Sifat</td><td>:</td><td>{t.sifat}</td></tr>
          <tr><td>Lampiran</td><td>:</td><td>-</td></tr>
          <tr><td>Hal</td><td>:</td><td><strong>{s!.hal}</strong></td></tr>
        </tbody></table>
        <p style={{ marginTop: ".8rem" }}>Yth. Bapak/Ibu Orang Tua/Wali dari<br /><strong>{isi.siswa.nama}</strong><br />di Tempat</p>

        <p>Dengan hormat,</p>
        <p>{t.pembuka}</p>
        <table className="identitas"><tbody>
          <tr><td>Nama</td><td>:</td><td><strong>{isi.siswa.nama}</strong></td></tr>
          <tr><td>NISN</td><td>:</td><td>{isi.siswa.nisn ?? "-"}</td></tr>
          <tr><td>Kelas</td><td>:</td><td>{isi.siswa.rombel}</td></tr>
          {isi.siswa.wali_kelas && <tr><td>Wali Kelas</td><td>:</td><td>{isi.siswa.wali_kelas}</td></tr>}
        </tbody></table>
        <p>{t.sp ? <>Peserta didik tersebut {t.sesudahIdentitas}</> : t.sesudahIdentitas}</p>

        {t.sp && isi.pelanggaran.length > 0 && (
          <table className="tabel-surat"><thead><tr><th>No</th><th>Tanggal</th><th>Pelanggaran</th><th>Poin</th></tr></thead>
            <tbody>
              {isi.pelanggaran.slice(-12).map((x, i) => <tr key={i}><td>{i + 1}</td><td>{tglPanjang(x.tanggal)}</td><td>{x.uraian}</td><td>{x.poin}</td></tr>)}
              <tr><td colSpan={3} style={{ textAlign: "right" }}><strong>Total poin tahun ajaran {isi.ta}</strong></td><td><strong>{isi.total_poin}</strong></td></tr>
            </tbody></table>
        )}

        <p>{t.undangan}</p>
        <table className="identitas"><tbody>
          <tr><td>Hari/Tanggal</td><td>:</td><td>{hariTgl(s!.jadwal_hadir)}</td></tr>
          <tr><td>Pukul</td><td>:</td><td>{jam(s!.jadwal_hadir)}</td></tr>
          <tr><td>Tempat</td><td>:</td><td>{s!.tempat}</td></tr>
          <tr><td>Menemui</td><td>:</td><td>{isi.menemui}</td></tr>
        </tbody></table>
        {t.catatanTahap && <p>{t.catatanTahap}</p>}
        <p>{t.berhalangan}</p>
        <p>{t.penutup}</p>

        <div className="ttd-baris">
          <div className="qr"><img src={qr} alt="Kode QR verifikasi keaslian surat" width={75} height={75} />
            <small>Verifikasi keaslian:<br />{base.replace(/^https?:\/\//, "")}/verifikasi<br />Kode: <strong>{s!.kode_verifikasi}</strong></small></div>
          <div className="ttd">
            <div>{s!.penandatangan_jabatan},</div>
            <div className="ruang-ttd" />
            <strong>{s!.penandatangan_nama}</strong>
            {s!.penandatangan_nip && <div>NIP. {s!.penandatangan_nip}</div>}
          </div>
        </div>
        <p className="tembusan"><strong>Tembusan:</strong> 1. Wali Kelas; 2. Guru BK; 3. Arsip.</p>

        <div className="talon">
          <div className="gunting">✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div>
          <strong>TANDA TERIMA DAN KONFIRMASI KEHADIRAN</strong> (dikembalikan kepada Wali Kelas)
          <table className="isian"><tbody>
            <tr><td>Nomor surat</td><td>: {s!.nomor}</td><td>Peserta didik</td><td>: {isi.siswa.nama} ({isi.siswa.rombel})</td></tr>
            <tr><td>Nama orang tua/wali</td><td>: .............................</td><td>No. HP</td><td>: .............................</td></tr>
            <tr><td colSpan={2}>☐ Akan hadir sesuai jadwal &nbsp;&nbsp; ☐ Berhalangan, usul jadwal: ..................</td><td colSpan={2} style={{ textAlign: "center" }}>Tanda tangan orang tua/wali<br /><br />( ........................... )</td></tr>
          </tbody></table>
        </div>
      </article>
    </>
  );
}
