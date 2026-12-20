import "./rangka.css";

// Kerangka abu-abu yang tampil sementara data halaman dimuat (menggantikan layar kosong).
export function Rangka() {
  return (
    <div className="rangka" role="status" aria-label="Memuat halaman">
      <div className="blok judul" />
      <div className="blok kartu" />
      <div className="blok kartu" />
      <div className="blok baris" />
      <div className="blok baris" />
    </div>
  );
}
