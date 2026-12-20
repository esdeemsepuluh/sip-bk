"use client";
import { useFormStatus } from "react-dom";

// Tombol kirim untuk formulir yang memakai server action: menampilkan "memproses" dan menolak klik ganda,
// supaya pengguna tidak menekan tombol berulang kali sementara server masih bekerja.
export function TombolKirim({ children, memproses = "Memproses…" }: { children: React.ReactNode; memproses?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="tombol" type="submit" disabled={pending} aria-busy={pending}>
      {pending ? memproses : children}
    </button>
  );
}
