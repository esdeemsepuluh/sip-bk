"use client";
import { useActionState, useEffect, useState } from "react";
import { buatAkunSiswa, resetSandiSiswa, type Acak, type HasilBatch, type HasilReset } from "./actions";

export function PembuatAkun({ sisaAwal }: { sisaAwal: number }) {
  const [h, aksi, jalan] = useActionState<HasilBatch | null, FormData>(buatAkunSiswa, null);
  const [acak, setAcak] = useState<Acak[]>([]);
  useEffect(() => { if (h?.acak.length) setAcak((a) => [...a, ...h.acak]); }, [h]);
  const sisa = h ? h.sisa : sisaAwal;

  const unduh = () => {
    const csv = "Nama,Rombel,NISN,Kata sandi awal\n" + acak.map((x) => [x.nama, x.rombel, x.nisn, x.sandi].map((v) => `"${v}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "sandi-awal-acak.csv"; a.click();
  };

  return (
    <>
      <form action={aksi}>
        <button className="tombol tombol-auto" type="submit" disabled={jalan || sisa === 0}>
          {jalan ? "Membuat akun… mohon tunggu" : sisa === 0 ? "Semua akun sudah dibuat" : `Buat akun siswa (sisa ${sisa})`}
        </button>
      </form>
      {h && (
        <div className="info" style={{ marginTop: "1rem" }} role="status">
          Dibuat: {h.dibuat}. Sudah ada dan ditautkan: {h.sudahAda}. Gagal: {h.gagal.length}. Sisa: {h.sisa}.
          {h.sisa > 0 && " Tekan tombol lagi untuk melanjutkan."}
        </div>
      )}
      {h?.galat && <div className="galat" role="alert">{h.galat}</div>}
      {h && h.gagal.length > 0 && (
        <details style={{ marginTop: ".5rem" }}><summary>Lihat yang gagal ({h.gagal.length})</summary>
          <ul>{h.gagal.slice(0, 50).map((g, i) => <li key={i}>{g.nama}: {g.alasan}</li>)}</ul></details>
      )}
      {acak.length > 0 && (
        <section style={{ marginTop: "1.5rem" }}>
          <h3>Kata sandi acak ({acak.length} siswa tanpa tanggal lahir)</h3>
          <p><strong>Catat atau unduh sekarang.</strong> Kata sandi ini tidak disimpan dan tidak akan ditampilkan lagi. Bagikan lewat wali kelas atau guru BK.</p>
          <button className="tombol pelan" type="button" onClick={unduh}>Unduh CSV</button>
          <table className="tabel" style={{ marginTop: ".8rem" }}>
            <thead><tr><th>Nama</th><th>Rombel</th><th>NISN</th><th>Kata sandi awal</th></tr></thead>
            <tbody>{acak.map((x) => <tr key={x.nisn}><td>{x.nama}</td><td>{x.rombel}</td><td>{x.nisn}</td><td><code>{x.sandi}</code></td></tr>)}</tbody>
          </table>
        </section>
      )}
    </>
  );
}

export function ResetSandi() {
  const [h, aksi, jalan] = useActionState<HasilReset | null, FormData>(resetSandiSiswa, null);
  return (
    <>
      <form action={aksi} className="baris">
        <input name="nisn" inputMode="numeric" placeholder="NISN siswa" aria-label="NISN siswa" required
          style={{ padding: ".55rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit" }} />
        <button className="tombol tombol-auto" type="submit" disabled={jalan}>Kembalikan ke kata sandi awal</button>
      </form>
      {h && (
        <div className={h.nama ? "info" : "galat"} style={{ marginTop: ".8rem" }} role="status">
          {h.pesan} {h.nama && <>({h.nama})</>}
          {h.sandi && <> Kata sandi sementara: <code>{h.sandi}</code> (catat sekarang).</>}
          {h.nama && !h.sandi && <> Kata sandi awal = tanggal lahir (HHBBTTTT).</>}
        </div>
      )}
    </>
  );
}
