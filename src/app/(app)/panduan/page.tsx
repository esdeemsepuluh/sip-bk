import { ambilSesi, modeAktif } from "@/lib/peran";
import { PanduanIsi } from "./PanduanIsi";

export const metadata = { title: "Panduan" };

// Panduan mengikuti peran yang sedang aktif pada akun yang login.
export default async function Panduan() {
  const sesi = (await ambilSesi())!;
  const { mode, tersedia, menu } = await modeAktif(sesi.peran);
  return <PanduanIsi mode={mode} tersedia={tersedia} menu={menu} />;
}
