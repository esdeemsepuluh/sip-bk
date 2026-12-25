import { Suspense } from "react";
import Link from "next/link";
import { bkServer } from "@/lib/supabase/server";
import { PendampingSaya } from "./PendampingSaya";
import { DAFTAR_RENTANG, type Rentang } from "@/lib/rentang-hadir";
import { ambilRekap, daftarPeriode, periodeKini } from "@/lib/arsip-hadir";
import { SegarkanOtomatis } from "./SegarkanOtomatis";
import { HariIniLive } from "./KartuHadir";

const S = Number(process.env.SCHOOL_ID ?? 1);

// Beranda siswa: poin pelanggaran dan kehadiran ditampilkan menonjol agar siswa selalu sadar posisinya.
export async function BerandaSiswa({ nama, rentang = "semester" }: { nama: string; rentang?: Rentang }) {
  const sb = await bkServer();
  const kini = periodeKini();
  const judulHadir = rentang === "tahun" ? "Kehadiran tahun ajaran ini" : `Kehadiran semester ${kini.smt === "GASAL" ? "Gasal" : "Genap"}`;
  const { data: m } = await sb.from("murid").select("id,master_murid_id,nama,nisn,rombel:rombel_id(nama)").eq("school_id", S).limit(1).maybeSingle();
  if (!m) return <h1>Halo, {nama}</h1>;

  const [{ data: poin }, { data: tahap }, { data: pel }, { data: sk }, { data: kh }, { data: ps }] = await Promise.all([
    sb.from("v_poin_murid").select("total_poin").eq("murid_id", m.id).maybeSingle(),
    sb.from("tahap_sanksi").select("poin_min,nama_tahap").eq("school_id", S).order("poin_min"),
    sb.from("pelanggaran_murid").select("tanggal,poin,status,tt:tata_tertib_id(uraian)").eq("murid_id", m.id).neq("status", "dibatalkan").order("tanggal", { ascending: false }).limit(3),
    sb.from("sanksi_murid").select("status,tahap:tahap_id(nama_tahap)").eq("murid_id", m.id).neq("status", "dibatalkan"),
    ambilRekap([{ ...(m as any), rombel: (m as any).rombel?.nama }], daftarPeriode(rentang)).then((a) => ({ data: a.data.get(m.id)!.hari })),
    sb.from("pengaturan_sekolah").select("tahun_ajaran_aktif").eq("school_id", S).maybeSingle(),
  ]);

  const total = Number(poin?.total_poin ?? 0);
  const berikut = (tahap ?? []).find((t: any) => t.poin_min > total);
  const band = total >= 75 ? { k: "merah", t: "Waspada: mendekati tahap sanksi berikutnya" } : total >= 50 ? { k: "oranye", t: "Peringatan: sudah mencapai tahap peringatan" }
    : total >= 25 ? { k: "kuning", t: "Hati-hati: poinmu mulai bertambah" } : { k: "hijau", t: "Aman: pertahankan ya" };
  const persen = berikut ? Math.min(100, Math.round((total / berikut.poin_min) * 100)) : 100;

  const harian = kh ?? [];
  const alpa = harian.filter((x: any) => x.status === "alpa").length;
  const sakit = harian.filter((x: any) => x.status === "sakit").length, izin = harian.filter((x: any) => x.status === "izin").length;
  const telat = harian.filter((x: any) => x.terlambat).length;
  const tgl = (d: string) => new Date(d + "T00:00:00+07:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

  return (
    <>
      <h1>Halo, {nama}</h1>
      <Suspense fallback={null}><PendampingSaya muridId={m.id} /></Suspense>
      <SegarkanOtomatis detik={60} />
      <div className="beranda-siswa">
        <section className={`kartu-poin ${band.k}`} aria-label="Poin pelanggaran">
          <div className="judul-kartu">Poin pelanggaranmu</div>
          <div className="angka-besar" aria-live="polite">{total}</div>
          <div className="status-poin">{band.t}</div>
          <div className="bar" role="progressbar" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100} aria-label="Menuju ambang berikutnya"><div style={{ width: `${persen}%` }} /></div>
          <p>{berikut ? <>Tersisa <strong>{berikut.poin_min - total} poin</strong> sebelum tahap <strong>{berikut.nama_tahap}</strong> ({berikut.poin_min} poin).</> : <>Poinmu sudah mencapai tahap tertinggi. Segera temui guru BK atau kesiswaan.</>}</p>
          {(sk ?? []).length > 0 && <p><strong>Tahap tercatat:</strong> {(sk ?? []).map((x: any) => x.tahap?.nama_tahap).join(", ")}</p>}
          <p className="kecil-teks">Tahun ajaran {ps?.tahun_ajaran_aktif}. Poin diputihkan tiap tahun ajaran, kecuali pelanggaran berat tertentu. Datang tepat waktu, hadir, dan berseragam rapi menjaga poinmu tetap rendah.</p>
          <Link href="/poin-saya" className="tautan-kartu">Lihat rincian dan ajukan keberatan</Link>
        </section>

        <section className="kartu-hadir" aria-label={judulHadir}>
          <div className="judul-kartu">{judulHadir}</div>
          <HariIniLive />
          <Link href="/ketidakhadiran" className="tautan-kartu">Lihat rincian ketidakhadiran</Link>
          <nav className="pilih-rentang" aria-label="Rentang kehadiran">
            {DAFTAR_RENTANG.map((r) => (
              <Link key={r.nilai} href={`/?rentang=${r.nilai}`} scroll={false} replace aria-current={r.nilai === rentang ? "true" : undefined}>{r.label}</Link>
            ))}
          </nav>
          {harian.length === 0 ? (
            <p className="kecil-teks">Belum ada presensi tercatat pada rentang ini. Presensi harianmu akan tampil di sini otomatis begitu guru mengisinya.</p>
          ) : (
            <>
              <div className="angka-besar">{sakit + izin + alpa}</div>
              <p>hari tidak hadir</p>
              <div className="rincian-hadir">
                <span>Sakit <strong>{sakit}</strong></span><span>Izin <strong>{izin}</strong></span>
                <span className={alpa > 0 ? "awas" : ""}>Tanpa keterangan <strong>{alpa}</strong></span><span>Terlambat <strong>{telat}</strong></span>
              </div>
              {alpa > 0 && <p className="awas-teks">Ketidakhadiran tanpa keterangan dapat menambah poin pelanggaran. Bila ada kendala, beri kabar wali kelas atau ceritakan kepada guru BK.</p>}
              <details className="kecil-teks">
                <summary style={{ cursor: "pointer" }}>Sumber data</summary>
                <p className="kecil-teks">Dari {harian.length} hari tercatat, bersumber dari presensi guru. Semester yang sudah dikunci tidak berubah lagi.{<> Ditampilkan pukul {new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Jakarta" })}.</>}</p>
              </details>
            </>
          )}
        </section>

        <section className="kartu-terakhir" aria-label="Pelanggaran terakhir">
          <div className="judul-kartu">Catatan terakhir</div>
          {(pel ?? []).length === 0 ? <p>Tidak ada pelanggaran tercatat. Bagus, pertahankan!</p> : (
            <ul>{(pel ?? []).map((p: any, i: number) => <li key={i}><span>{tgl(p.tanggal)}</span> {p.tt?.uraian} <strong>+{p.poin}</strong></li>)}</ul>
          )}
          <p className="kecil-teks">Merasa kesulitan menaati aturan atau ada hal yang mengganjal? <Link href="/konsultasi/baru">Ceritakan kepada guru BK</Link>, tanpa perlu datang dulu.</p>
        </section>
      </div>
    </>
  );
}
