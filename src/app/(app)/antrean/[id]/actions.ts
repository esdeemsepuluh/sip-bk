"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";

const S = Number(process.env.SCHOOL_ID ?? 1);
async function guruBk() {
  const s = await ambilSesi();
  if (!s || !s.peran.includes("guru_bk")) redirect("/");
  return { sesi: s!, sb: await bkServer() };
}
const balik = (id: number, e?: string, ok?: string): never => redirect(`/antrean/${id}?${e ? "e=" + encodeURIComponent(e) : "ok=" + (ok ?? "1")}`);

export async function balas(fd: FormData) {
  const { sesi, sb } = await guruBk();
  const id = Number(fd.get("id")), isi = String(fd.get("isi") ?? "").trim();
  if (!isi) balik(id, "Tulis balasan terlebih dahulu.");
  const { error } = await sb.from("pesan_tiket").insert({ tiket_id: id, pengirim: sesi.user.id, isi });
  balik(id, error ? "Balasan belum terkirim: " + error.message : undefined, "balas");
}

export async function simpanKeputusan(fd: FormData) {
  const { sesi, sb } = await guruBk();
  const id = Number(fd.get("id")), keputusan = String(fd.get("keputusan") ?? "");
  const selesai = fd.get("aksi") === "selesai";
  if (!["selesai_daring", "lanjut_daring", "tatap_muka"].includes(keputusan)) balik(id, "Pilih keputusan layanan.");
  const tgl = String(fd.get("tanggal") ?? ""), wkt = String(fd.get("waktu") ?? "");
  if (keputusan === "tatap_muka" && (!tgl || !wkt)) balik(id, "Isi tanggal dan jam untuk pertemuan tatap muka.");
  const upd: Record<string, any> = {
    keputusan, ditangani_oleh: sesi.user.id,
    jadwal_tatap_muka: keputusan === "tatap_muka" ? `${tgl}T${wkt}:00+07:00` : null,
    tempat_tatap_muka: keputusan === "tatap_muka" ? String(fd.get("tempat") ?? "").trim() || null : null,
  };
  if (selesai) { upd.status = "selesai"; upd.selesai_pada = new Date().toISOString(); }
  const { error } = await sb.from("tiket_konsultasi").update(upd).eq("id", id);
  balik(id, error?.message, selesai ? "selesai" : "keputusan");
}

export async function ubahJalur(fd: FormData) {
  const { sb } = await guruBk();
  const id = Number(fd.get("id")), ke = String(fd.get("ke"));
  if (ke === "kuning" && fd.get("yakin") !== "on") balik(id, "Centang konfirmasi bahwa Anda sudah membaca dan menilai kasus ini aman.");
  const { error } = await sb.from("tiket_konsultasi").update(ke === "merah" ? { jalur: "merah", urgensi: "darurat" } : { jalur: "kuning", urgensi: "segera" }).eq("id", id);
  balik(id, error?.message, "jalur");
}

export async function simpanCatatan(fd: FormData) {
  const { sesi, sb } = await guruBk();
  const id = Number(fd.get("id")), t = (k: string) => String(fd.get(k) ?? "").trim() || null;
  const { data: tk } = await sb.from("tiket_konsultasi").select("murid_id").eq("id", id).maybeSingle();
  if (!tk) balik(id, "Percakapan tidak ditemukan.");
  if (!t("identifikasi") && !t("tindakan") && !t("tindak_lanjut") && !t("isi_rahasia")) balik(id, "Isi minimal satu bagian catatan.");
  const { error } = await sb.from("catatan_bk").insert({
    school_id: S, murid_id: tk!.murid_id, tiket_id: id, identifikasi: t("identifikasi"), tindakan: t("tindakan"),
    tindak_lanjut: t("tindak_lanjut"), isi_rahasia: t("isi_rahasia"), dibuat_oleh: sesi.user.id,
    tanggal_layanan: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }),
  });
  balik(id, error ? "Catatan hanya dapat ditulis guru BK yang bertugas pada rombel siswa ini." : undefined, "catatan");
}

export async function bagikanRingkasan(fd: FormData) {
  const { sesi, sb } = await guruBk();
  const id = Number(fd.get("id")), ringkasan = String(fd.get("ringkasan") ?? "").trim();
  const saran = String(fd.get("saran") ?? "").trim() || null;
  const penerima = fd.getAll("penerima").map(String);
  if (!penerima.length) balik(id, "Pilih minimal satu penerima.");
  if (ringkasan.length < 10) balik(id, "Tulis ringkasan (minimal 10 karakter).");
  if (fd.get("tanpa_kutipan") !== "on") balik(id, "Centang pernyataan bahwa ringkasan tidak memuat kutipan curhat atau detail pribadi yang tidak perlu.");
  const { data: tk } = await sb.from("tiket_konsultasi").select("murid_id").eq("id", id).maybeSingle();
  if (!tk) balik(id, "Percakapan tidak ditemukan.");
  const { error } = await sb.from("catatan_dibagikan").insert(penerima.map((u) => ({
    school_id: S, murid_id: tk!.murid_id, ringkasan, saran_tindak_lanjut: saran, dibagikan_ke: u, dibagikan_oleh: sesi.user.id, siswa_diberitahu: fd.get("diberitahu") === "on",
  })));
  balik(id, error ? "Ringkasan hanya dapat dibagikan guru BK yang bertugas pada rombel siswa ini, kepada guru wali atau wali kelasnya." : undefined, "bagikan");
}
