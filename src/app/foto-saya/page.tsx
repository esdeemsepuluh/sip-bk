import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { identitasFoto, wajibUnggah } from "@/lib/foto/saya";
import { Avatar } from "../Avatar";
import { FormFoto } from "./FormFoto";

// Halaman ini sengaja di luar grup (app) agar tidak terkena pengalihan wajib-foto (tidak ada putaran).
export default async function FotoSaya() {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  const id = await identitasFoto(sesi.user.id, sesi.peran);
  if (!id) redirect("/");
  const wajib = await wajibUnggah(id);
  return (
    <main className="tengah">
      <div className="kotak">
        <img className="logo-kotak" src="/brand/logo-sekolah.png" alt="Logo SMK Negeri 10 Semarang" width={56} height={53} />
        <h2>{id.versi > 0 ? "Ganti foto" : "Unggah fotomu"}</h2>
        <p>{wajib
          ? "Foto dibutuhkan agar guru mudah mengenalimu saat berkomunikasi di aplikasi. Cukup sekali: foto yang sama dipakai di SIP-BK, SIMGUWA, dan SIMEKS."
          : "Foto ini dipakai di SIP-BK, SIMGUWA, dan SIMEKS."}</p>
        {id.versi > 0 && <div style={{ textAlign: "center", marginBottom: ".8rem" }}><Avatar jenis={id.jenis} id={id.masterId} versi={id.versi} nama={id.nama} ukuran={72} /></div>}
        <FormFoto wajib={wajib} />
      </div>
    </main>
  );
}
