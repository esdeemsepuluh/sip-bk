"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";
import { KATEGORI, type Kategori } from "@/lib/layanan";

const S = Number(process.env.SCHOOL_ID ?? 1);

async function siswaSaya() {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const sb = await bkServer();
  const { data: m } = await sb.from("murid").select("id").eq("user_id", sesi!.user.id).maybeSingle();
  if (!m) redirect("/konsultasi");
  return { sb, sesi: sesi!, murid: m! };
}
const tolak = (pesan: string, kat?: string): never =>
  redirect(`/konsultasi/baru?${kat ? `kategori=${kat}&` : ""}e=${encodeURIComponent(pesan)}`);

export async function buatKonsultasi(fd: FormData) {
  const { sb, sesi, murid } = await siswaSaya();
  const kat = String(fd.get("kategori")) as Kategori;
  const urg = String(fd.get("urgensi") ?? "biasa");
  const isi = String(fd.get("isi") ?? "").trim();
  if (!(kat in KATEGORI)) redirect("/konsultasi/baru");
  if (!["biasa", "segera", "darurat"].includes(urg)) tolak("Pilih tingkat kebutuhan.", kat);
  if (isi.length < 10) tolak("Ceritakan sedikit lebih lengkap (minimal 10 karakter).", kat);
  if (isi.length > 3000) tolak("Cerita terlalu panjang. Ringkas dulu, selanjutnya bisa dilanjutkan lewat balasan.", kat);
  if (fd.get("paham") !== "on") tolak("Centang pernyataan tentang batas kerahasiaan.", kat);

  const { data: r } = await sb.rpc("ada_risiko", { p_teks: isi });
  const risiko = urg === "darurat" || r === true;

  const { data: t, error } = await sb.from("tiket_konsultasi").insert({
    school_id: S, murid_id: murid.id, kategori: kat, urgensi: risiko ? "darurat" : urg, jalur: risiko ? "merah" : "kuning",
    ringkasan: isi.slice(0, 80), paham_batas_rahasia: true,
  }).select("id").single();
  if (error || !t) tolak(error?.message.includes("3 percakapan") ? "Masih ada 3 percakapan yang belum selesai. Lanjutkan salah satunya dulu." : "Belum bisa mengirim. Coba lagi sebentar.", kat);

  const { error: e2 } = await sb.from("pesan_tiket").insert({ tiket_id: t!.id, pengirim: sesi.user.id, isi });
  if (e2) redirect(`/konsultasi/${t!.id}?e=${encodeURIComponent("Percakapan dibuat, tetapi pesan belum terkirim. Kirim ulang di bawah.")}`);
  redirect(`/konsultasi/${t!.id}?baru=1${risiko ? "&krisis=1" : ""}`);
}

export async function kirimPesan(fd: FormData) {
  const { sb, sesi } = await siswaSaya();
  const id = Number(fd.get("tiket")), isi = String(fd.get("isi") ?? "").trim();
  if (!id || !isi) redirect(`/konsultasi/${id}`);
  if (isi.length > 3000) redirect(`/konsultasi/${id}?e=${encodeURIComponent("Pesan terlalu panjang (maks 3000 karakter).")}`);
  const { data: r } = await sb.rpc("ada_risiko", { p_teks: isi });
  const { error } = await sb.from("pesan_tiket").insert({ tiket_id: id, pengirim: sesi.user.id, isi });
  if (error) redirect(`/konsultasi/${id}?e=${encodeURIComponent(error.message.includes("Terlalu banyak") ? "Terlalu banyak pesan dalam satu jam. Tunggu sebentar ya." : "Pesan belum terkirim. Coba lagi.")}`);
  redirect(`/konsultasi/${id}${r === true ? "?krisis=1" : ""}`);
}
