import { redirect } from "next/navigation";
import { ambilSesi, modeAktif, NAMA_MODE } from "@/lib/peran";
import { keluar } from "../login/actions";
import { gantiMode } from "./aksi";
import { bkServer } from "@/lib/supabase/server";
import { Kerangka } from "./Kerangka";

export default async function KerangkaApp({ children }: { children: React.ReactNode }) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  if (sesi.user.app_metadata?.wajib_ganti_password) redirect("/ganti-password");
  if (sesi.peran.length === 0) redirect("/menunggu");
  const { mode, tersedia, menu } = await modeAktif(sesi.peran);
  const { count: belumDibaca } = await (await bkServer()).from("notifikasi").select("id", { count: "exact", head: true }).is("dibaca_pada", null);
  let merah = 0;
  if (sesi.peran.includes("guru_bk")) {
    const { count } = await (await bkServer()).from("tiket_konsultasi").select("id", { count: "exact", head: true })
      .eq("jalur", "merah").neq("status", "selesai").eq("terakhir_dari", "siswa");
    merah = count ?? 0;
  }
  return (
    <Kerangka
      menu={menu}
      nama={sesi.nama}
      modeAktif={mode}
      opsiMode={tersedia.map((m) => ({ nilai: m, label: NAMA_MODE[m] }))}
      belumDibaca={belumDibaca ?? 0}
      gantiMode={gantiMode}
      keluar={keluar}
    >
      {merah > 0 && (
        <a className="banner-merah" href="/antrean" role="alert">
          <strong>{merah} kasus prioritas menunggu balasan guru BK.</strong> Buka antrean sekarang.
        </a>
      )}
      {children}
    </Kerangka>
  );
}
