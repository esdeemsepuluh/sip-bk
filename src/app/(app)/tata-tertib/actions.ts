"use server";
import { redirect } from "next/navigation";
import { bkAdmin } from "@/lib/supabase/admin";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";

const S = Number(process.env.SCHOOL_ID ?? 1);
const KATEGORI = ["Sikap Perilaku", "Kerajinan", "Kerapian"];
const kembali = (e?: string): never => redirect(e ? `/tata-tertib?e=${encodeURIComponent(e)}` : "/tata-tertib?ok=1");

async function wajibPengelola() {
  const s = await ambilSesi();
  if (!s || !(s.peran.includes("kesiswaan") || s.peran.includes("admin"))) redirect("/tata-tertib");
  return s!;
}
const audit = (uid: string, aksi: string) => bkAdmin().from("audit_log").insert({ school_id: S, user_id: uid, aksi, tabel: "tata_tertib" });

export async function simpanTataTertib(fd: FormData) {
  const sesi = await wajibPengelola();
  const ids = String(fd.get("ids") ?? "").split(",").map(Number).filter(Boolean);
  const baris = ids.map((id) => ({
    id, poin: Number(fd.get(`p_${id}`)),
    boleh_wali_kelas: fd.get(`w_${id}`) === "on", aktif: fd.get(`a_${id}`) === "on",
  }));
  if (baris.some((b) => !Number.isInteger(b.poin) || b.poin < 0 || b.poin > 150)) kembali("Poin harus bilangan bulat 0 sampai 150.");
  const sb = await bkServer();
  for (let i = 0; i < baris.length; i += 10) {
    const hasil = await Promise.all(baris.slice(i, i + 10).map((b) =>
      sb.from("tata_tertib").update({ poin: b.poin, boleh_wali_kelas: b.boleh_wali_kelas, aktif: b.aktif }).eq("id", b.id)));
    const gagal = hasil.find((h) => h.error);
    if (gagal) kembali(gagal.error!.message);
  }
  await audit(sesi.user.id, "ubah daftar tata tertib");
  kembali();
}

export async function tambahJenis(fd: FormData) {
  const sesi = await wajibPengelola();
  const kode = String(fd.get("kode") ?? "").trim().toUpperCase();
  const kategori = String(fd.get("kategori") ?? ""), uraian = String(fd.get("uraian") ?? "").trim();
  const poin = Number(fd.get("poin"));
  if (!/^[A-Z]\d{2,3}$/.test(kode)) kembali("Kode harus satu huruf diikuti angka, misalnya A34.");
  if (!KATEGORI.includes(kategori) || uraian.length < 5) kembali("Lengkapi kategori dan uraian pelanggaran.");
  if (!Number.isInteger(poin) || poin < 1 || poin > 149) kembali("Poin jenis baru 1 sampai 149. Jenis 150 poin (langsung berat) ditambahkan lewat admin basis data.");
  const sb = await bkServer();
  const { data: akhir } = await sb.from("tata_tertib").select("urutan").eq("school_id", S).eq("kategori", kategori).order("urutan", { ascending: false }).limit(1);
  const { error } = await sb.from("tata_tertib").insert({
    school_id: S, kode, kategori, uraian, poin, urutan: (akhir?.[0]?.urutan ?? 0) + 1, boleh_wali_kelas: fd.get("wk") === "on",
  });
  if (error) kembali(error.code === "23505" ? "Kode itu sudah dipakai." : error.message);
  await audit(sesi.user.id, `tambah jenis pelanggaran ${kode}`);
  kembali();
}

export async function simpanTahunAjaran(fd: FormData) {
  const sesi = await wajibPengelola();
  const ta = String(fd.get("ta") ?? "").trim();
  const m = ta.match(/^(\d{4})\/(\d{4})$/);
  if (!m || Number(m[2]) !== Number(m[1]) + 1) kembali("Format tahun ajaran: 2026/2027.");
  if (fd.get("paham") !== "on") kembali("Centang pernyataan bahwa poin tahun sebelumnya tidak lagi dihitung.");
  const { error } = await (await bkServer()).from("pengaturan_sekolah").update({ tahun_ajaran_aktif: ta }).eq("school_id", S);
  if (error) kembali(error.message);
  await audit(sesi.user.id, `ubah tahun ajaran aktif ke ${ta}`);
  kembali();
}
