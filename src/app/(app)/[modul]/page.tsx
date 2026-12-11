import { notFound } from "next/navigation";
import { ambilSesi, menuGabungan } from "@/lib/peran";

// Penampung sementara untuk modul yang belum dibuat. Hanya menu milik peran pengguna yang bisa dibuka.
export default async function Modul({ params }: { params: Promise<{ modul: string }> }) {
  const { modul } = await params;
  const sesi = (await ambilSesi())!;
  const item = menuGabungan(sesi.peran).find((m) => m.href === `/${modul}`);
  if (!item) notFound();
  return (
    <>
      <h1>{item!.label}</h1>
      <p>Modul ini dikerjakan pada tahap {item!.tahap}.</p>
    </>
  );
}
