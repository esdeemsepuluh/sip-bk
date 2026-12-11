"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";

async function wajibStaf() {
  const s = await ambilSesi();
  if (!s || !["kesiswaan", "admin", "guru_bk"].some((p) => s.peran.includes(p as any))) redirect("/");
  return s!;
}
const kembali = (e?: string): never => redirect(e ? `/sanksi?e=${encodeURIComponent(e)}` : "/sanksi?ok=1");

export async function ubahSanksi(fd: FormData) {
  const sesi = await wajibStaf();
  const id = Number(fd.get("id")), status = String(fd.get("status")), catatan = String(fd.get("catatan") ?? "").trim();
  const berat = fd.get("berat") === "1";
  if (!["diproses", "selesai"].includes(status)) kembali("Status tidak valid.");
  if (status === "selesai" && berat && catatan.length < 10) kembali("Tahap ini butuh keputusan manusia: tuliskan keputusan dan dasarnya pada catatan (minimal 10 karakter).");
  const { error } = await (await bkServer()).from("sanksi_murid").update({
    status, ditangani_oleh: sesi.user.id, catatan: catatan || null,
    selesai_pada: status === "selesai" ? new Date().toISOString() : null,
  }).eq("id", id);
  kembali(error?.message);
}

export async function putusKeberatan(fd: FormData) {
  await wajibStaf();
  const id = Number(fd.get("id")), putusan = String(fd.get("putusan")), alasan = String(fd.get("alasan") ?? "").trim();
  if (!["aktif", "dibatalkan"].includes(putusan)) kembali("Putusan tidak valid.");
  const sb = await bkServer();
  const { data: p } = await sb.from("pelanggaran_murid").select("catatan").eq("id", id).maybeSingle();
  const catatan = [p?.catatan, `Putusan keberatan: ${putusan === "aktif" ? "dipertahankan" : "dibatalkan"}${alasan ? " (" + alasan + ")" : ""}`].filter(Boolean).join(" | ");
  const { error } = await sb.from("pelanggaran_murid").update({ status: putusan, catatan }).eq("id", id).eq("status", "ditinjau");
  kembali(error?.message);
}
