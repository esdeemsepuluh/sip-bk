"use server";
import { redirect } from "next/navigation";
import { bkAdmin } from "@/lib/supabase/admin";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";
import { periksaGambar } from "@/lib/gambar";

const S = Number(process.env.SCHOOL_ID ?? 1);
const kembali = (e?: string): never => redirect(e ? `/pengaturan-surat?e=${encodeURIComponent(e)}` : "/pengaturan-surat?ok=1");

async function wajibPengelola() {
  const s = await ambilSesi();
  if (!s || !(s.peran.includes("kesiswaan") || s.peran.includes("admin"))) redirect("/");
  return s!;
}
const audit = (uid: string, aksi: string) => bkAdmin().from("audit_log").insert({ school_id: S, user_id: uid, aksi, tabel: "pengaturan_surat" });

export async function unggahKop(fd: FormData) {
  const sesi = await wajibPengelola();
  const file = fd.get("kop");
  if (!(file instanceof File) || file.size === 0) kembali("Pilih berkas gambar kop terlebih dahulu.");
  const f = file as File;
  if (f.size > 2 * 1024 * 1024) kembali("Ukuran berkas maksimal 2 MB.");
  const buf = Buffer.from(await f.arrayBuffer());
  const info = periksaGambar(buf);
  if (!info) kembali("Berkas harus gambar PNG atau JPEG yang valid.");
  if (info!.lebar < 600) kembali(`Gambar terlalu kecil (${info!.lebar} px). Gunakan lebar minimal 600 px, sebaiknya 1600 px atau lebih.`);
  if (info!.lebar / info!.tinggi < 2.5) kembali("Bentuk gambar tidak seperti kop surat (terlalu tinggi). Gunakan gambar kop yang melebar.");
  const { error } = await (await bkServer()).from("pengaturan_surat").update({
    kop_gambar: `data:${info!.mime};base64,${buf.toString("base64")}`, kop_lebar: info!.lebar, kop_tinggi: info!.tinggi, kop_diubah_pada: new Date().toISOString(),
  }).eq("school_id", S);
  if (error) kembali(error.message);
  await audit(sesi.user.id, "unggah kop surat");
  kembali();
}

export async function hapusKop() {
  const sesi = await wajibPengelola();
  const { error } = await (await bkServer()).from("pengaturan_surat").update({ kop_gambar: null, kop_lebar: null, kop_tinggi: null, kop_diubah_pada: new Date().toISOString() }).eq("school_id", S);
  if (error) kembali(error.message);
  await audit(sesi.user.id, "hapus gambar kop surat");
  kembali();
}

export async function simpanPengaturan(fd: FormData) {
  const sesi = await wajibPengelola();
  const t = (k: string) => String(fd.get(k) ?? "").trim();
  const v = {
    nama_sekolah: t("nama_sekolah"), kota: t("kota"), kepala_jabatan: t("kepala_jabatan"), kepala_nama: t("kepala_nama"),
    kepala_nip: t("kepala_nip"), kode_arsip: t("kode_arsip"), singkatan: t("singkatan"), tempat_default: t("tempat_default"),
    kop_1: t("kop_1"), kop_2: t("kop_2"), kop_3: t("kop_3"), alamat: t("alamat"), kontak: t("kontak"),
  };
  if (!v.nama_sekolah || !v.kota || !v.kepala_jabatan || !v.kepala_nama || !v.tempat_default) kembali("Nama sekolah, kota, jabatan, nama kepala sekolah, dan tempat pertemuan wajib diisi.");
  if (!/^[A-Za-z0-9.\-]+$/.test(v.singkatan)) kembali("Singkatan pada nomor surat hanya boleh huruf, angka, titik, dan strip.");
  if (!/^[0-9A-Za-z.\-]*$/.test(v.kode_arsip)) kembali("Kode arsip hanya boleh huruf, angka, titik, dan strip (atau dikosongkan).");
  const { error } = await (await bkServer()).from("pengaturan_surat").update(v).eq("school_id", S);
  if (error) kembali(error.message);
  await audit(sesi.user.id, "ubah pengaturan surat");
  kembali();
}
