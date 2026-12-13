"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";
import { JENIS_LAYANAN } from "@/lib/layanan";

const S = Number(process.env.SCHOOL_ID ?? 1);

export async function simpanJurnal(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) redirect("/");
  const rombel = String(fd.get("rombel") ?? "");
  const balik = (q: string): never => redirect(`/catatan-bk?rombel=${rombel}&${q}`);
  const ids = fd.getAll("murid").map(Number).filter(Boolean);
  const jenis = String(fd.get("jenis") ?? "");
  const tanggal = String(fd.get("tanggal") ?? "");
  const t = (k: string) => String(fd.get(k) ?? "").trim() || null;
  const hariIni = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const durasi = fd.get("durasi") ? Number(fd.get("durasi")) : null;

  if (!ids.length) balik("e=" + encodeURIComponent("Pilih minimal satu siswa."));
  if (!(jenis in JENIS_LAYANAN)) balik("e=" + encodeURIComponent("Pilih jenis layanan."));
  if (!tanggal || tanggal > hariIni) balik("e=" + encodeURIComponent("Tanggal layanan tidak boleh kosong atau di masa depan."));
  if (durasi !== null && (!Number.isInteger(durasi) || durasi < 1 || durasi > 600)) balik("e=" + encodeURIComponent("Durasi 1 sampai 600 menit."));
  if (!t("identifikasi") && !t("tindakan") && !t("tindak_lanjut") && !t("isi_rahasia")) balik("e=" + encodeURIComponent("Isi minimal satu bagian catatan."));

  const { error } = await (await bkServer()).from("catatan_bk").insert(ids.map((m) => ({
    school_id: S, murid_id: m, jenis_layanan: jenis, tanggal_layanan: tanggal, durasi_menit: durasi,
    identifikasi: t("identifikasi"), tindakan: t("tindakan"), tindak_lanjut: t("tindak_lanjut"), isi_rahasia: t("isi_rahasia"), dibuat_oleh: sesi!.user.id,
  })));
  if (error) balik("e=" + encodeURIComponent("Catatan hanya dapat ditulis untuk siswa di rombel penugasan Anda."));
  balik(`ok=${ids.length}`);
}
