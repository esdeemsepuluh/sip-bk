"use client";
export function TombolCetak() {
  return <button className="tombol tombol-auto" type="button" onClick={() => window.print()}>Cetak / simpan sebagai PDF</button>;
}
