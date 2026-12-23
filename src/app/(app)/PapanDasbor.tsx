import { jumlah, type Dasbor } from "@/lib/dasbor";
import { BatangJK, Cincin, KolomTren, Kartu, Kpi, LegendaJK, Tahapan, WARNA } from "./grafik";


// Ringkasan layanan BK untuk staf. Angka mengikuti wewenang akun (RLS): guru wali hanya melihat siswa binaannya,
// guru BK, kesiswaan, dan kepala sekolah melihat cakupan yang diizinkan peran masing-masing.
export function PapanDasbor({ d, peranLabel }: { d: Dasbor; peranLabel: string }) {
  const totalMurid = jumlah(d.murid), pend = jumlah(d.pendampingan);
  const pctSelesai = d.totalKonsultasi ? Math.round((d.konsultasiSelesai / d.totalKonsultasi) * 100) : 0;
  const aktifKons = d.konsultasiTahap.filter((t) => t.kunci !== "selesai").reduce((a, t) => a + jumlah(t.n), 0);
  const rujukanAktif = d.rujukan.filter((r) => r.kunci !== "selesai").reduce((a, r) => a + r.n, 0);
  const sanksiAktif = d.sanksi.filter((r) => r.kunci !== "selesai").reduce((a, r) => a + r.n, 0);
  return (
    <div className="dsb">
      <div className="dsb-kpis">
        <Kpi nilai={totalMurid} label="Siswa aktif" ket={`${d.murid.L} laki-laki · ${d.murid.P} perempuan`} />
        <Kpi nilai={pend} label="Siswa dalam pendampingan" ket={`${d.pendampingan.L} laki-laki · ${d.pendampingan.P} perempuan`} />
        <Kpi nilai={d.merahAktif} label="Kasus merah aktif" ket="belum selesai" nada={d.merahAktif > 0 ? "merah" : undefined} />
        <Kpi nilai={aktifKons} label="Konsultasi berjalan" ket={`${d.totalKonsultasi} konsultasi seluruhnya`} />
        <Kpi nilai={`${pctSelesai}%`} label="Konsultasi selesai" nada="hijau" />
      </div>

      <div className="dsb-grid">
        <Kartu judul="Rekap siswa" ket="Siswa aktif menurut jenis kelamin dan yang sedang didampingi">
          <Cincin tengah={String(totalMurid)} sub="siswa aktif" ringkas={`Siswa aktif ${totalMurid}: laki-laki ${d.murid.L}, perempuan ${d.murid.P}`}
            bagian={[{ label: "Laki-laki", nilai: d.murid.L, warna: WARNA.L }, { label: "Perempuan", nilai: d.murid.P, warna: WARNA.P }, ...(d.murid["?"] ? [{ label: "Belum diisi", nilai: d.murid["?"], warna: WARNA["?"] }] : [])]} />
          <p className="dsb-catatan">Dalam pendampingan: {pend} siswa ({totalMurid ? Math.round((pend / totalMurid) * 100) : 0}% dari siswa aktif).</p>
        </Kartu>

        <Kartu judul="Penyelesaian konsultasi" ket="Posisi tiap konsultasi, dipisah laki-laki dan perempuan">
          <LegendaJK />
          <BatangJK baris={d.konsultasiTahap.map((t) => ({ label: t.label, n: t.n }))} />
          {d.totalKonsultasi === 0 && <p className="dsb-kosong">Belum ada konsultasi.</p>}
        </Kartu>

        <Kartu judul="Jenis masalah yang dikonsultasikan" ket="Seluruh konsultasi menurut kategori">
          <LegendaJK />
          <BatangJK baris={d.konsultasiKategori.map((t) => ({ label: t.label, n: t.n }))} />
        </Kartu>

        <Kartu judul="Rujukan guru" ket={`${rujukanAktif} rujukan belum selesai`}>
          <Tahapan langkah={d.rujukan.map((r) => ({ label: r.label, n: r.n }))} />
        </Kartu>

        <Kartu judul="Tindak lanjut pelanggaran (sanksi)" ket={`${sanksiAktif} sanksi belum selesai`}>
          <Tahapan langkah={d.sanksi.map((r) => ({ label: r.label, n: r.n }))} />
        </Kartu>

        {d.tren && (
          <Kartu judul="Konsultasi masuk per minggu" ket="8 minggu terakhir (tanggal awal minggu)">
            <KolomTren seri={d.tren} />
          </Kartu>
        )}
      </div>
      <p className="dsb-catatan">Data sesuai wewenang peran Anda ({peranLabel}). Ringkasan ini hanya angka agregat, tanpa isi konsultasi.</p>
    </div>
  );
}
