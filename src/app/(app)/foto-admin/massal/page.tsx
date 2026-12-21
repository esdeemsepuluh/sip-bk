import Link from "next/link";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { Massal } from "./Massal";

export default async function FotoMassal() {
  const sesi = await ambilSesi();
  if (!sesi?.peran.includes("admin")) redirect("/");
  return (
    <>
      <p><Link href="/foto-admin">Kembali ke Foto pengguna</Link></p>
      <h1>Unggah foto massal</h1>
      <Massal />
    </>
  );
}
