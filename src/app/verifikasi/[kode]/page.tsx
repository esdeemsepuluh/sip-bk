import { bkAdmin } from "@/lib/supabase/admin";
import { NAMA_JENIS, tglPanjang, type JenisSurat } from "@/lib/surat";

// Halaman publik: hanya memastikan surat benar-benar diterbitkan sekolah. Tidak menampilkan data siswa.
export default async function Verifikasi({ params }: { params: Promise<{ kode: string }> }) {
  const { kode } = await params;
  const aman = /^[A-Za-z0-9]{12}$/.test(kode);
  const { data } = aman ? await bkAdmin().rpc("verifikasi_surat", { p_kode: kode }) : { data: null };
  const s = (data as any[] | null)?.[0];
  return (
    <main className="tengah">
      <div className="kotak">
        <h2>Verifikasi surat</h2>
        {!s ? <div className="galat" role="alert">Surat dengan kode ini tidak ditemukan. Mohon periksa kembali kodenya atau hubungi sekolah.</div> : (
          <>
            <div className={s.status === "terbit" ? "info" : "galat"} role="status">
              {s.status === "terbit" ? "Surat ini TERCATAT sah diterbitkan oleh sekolah." : "Surat ini telah DIBATALKAN oleh sekolah."}
            </div>
            <table className="tabel"><tbody>
              <tr><td>Penerbit</td><td>{s.nama_sekolah}</td></tr>
              <tr><td>Jenis surat</td><td>{NAMA_JENIS[s.jenis as JenisSurat]}</td></tr>
              <tr><td>Nomor</td><td>{s.nomor}</td></tr>
              <tr><td>Tanggal surat</td><td>{tglPanjang(s.tanggal_surat)}</td></tr>
            </tbody></table>
            <p><small>Untuk alasan privasi, data peserta didik tidak ditampilkan di halaman ini.</small></p>
          </>
        )}
      </div>
    </main>
  );
}
