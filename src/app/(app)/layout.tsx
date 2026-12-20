import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ambilSesi, modeAktif, NAMA_MODE } from "@/lib/peran";
import { keluar } from "../login/actions";
import { gantiMode } from "./aksi";
import { bkServer } from "@/lib/supabase/server";
import { Kerangka } from "./Kerangka";
import { identitasFoto, wajibUnggah, urlFotoSaya } from "@/lib/foto/saya";
import { FormFoto } from "../foto-saya/FormFoto";

// Dihitung terpisah dan dialirkan setelah halaman tampil, supaya hitungan ini tidak menunda isi halaman.
async function BannerMerah() {
  const sb = await bkServer();
  const { count } = await sb.from("tiket_konsultasi").select("id", { count: "exact", head: true })
    .eq("jalur", "merah").neq("status", "selesai").eq("terakhir_dari", "siswa");
  if (!count) return null;
  return (
    <a className="banner-merah" href="/antrean" role="alert">
      <strong>{count} kasus prioritas menunggu balasan guru BK.</strong> Buka antrean sekarang.
    </a>
  );
}

export default async function KerangkaApp({ children }: { children: React.ReactNode }) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  if (sesi.user.app_metadata?.wajib_ganti_password) redirect("/ganti-password");
  if (sesi.peran.length === 0) redirect("/menunggu");
  const sb = await bkServer();
  const [idFoto, { mode, tersedia, menu }, { count: belumDibaca }] = await Promise.all([
    identitasFoto(sesi.user.id, sesi.peran),
    modeAktif(sesi.peran),
    sb.from("notifikasi").select("id", { count: "exact", head: true }).is("dibaca_pada", null),
  ]);
  // Foto wajib: formulir unggah ditampilkan langsung di sini (bukan redirect), agar masuk dari halaman login
  // tidak melewati rantai pengalihan dan tidak terasa "tidak ada respon".
  if (await wajibUnggah(idFoto)) {
    return (
      <main className="tengah">
        <div className="kotak">
          <img className="logo-kotak" src="/brand/logo-sekolah.png" alt="Logo SMK Negeri 10 Semarang" width={56} height={53} />
          <h2>Unggah fotomu dulu</h2>
          <p>Foto dibutuhkan agar guru mudah mengenalimu saat berkomunikasi di aplikasi. Cukup sekali: foto yang sama dipakai di SIP-BK, SIMGUWA, dan SIMEKS.</p>
          <FormFoto wajib />
        </div>
      </main>
    );
  }
  return (
    <Kerangka
      menu={menu}
      nama={sesi.nama}
      fotoUrl={urlFotoSaya(idFoto)}
      modeAktif={mode}
      opsiMode={tersedia.map((m) => ({ nilai: m, label: NAMA_MODE[m] }))}
      belumDibaca={belumDibaca ?? 0}
      gantiMode={gantiMode}
      keluar={keluar}
    >
      {sesi.peran.includes("guru_bk") && <Suspense fallback={null}><BannerMerah /></Suspense>}
      {children}
    </Kerangka>
  );
}
