"use server";
import { revalidatePath } from "next/cache";
import { bkAdmin } from "@/lib/supabase/admin";
import { wajibAdmin } from "@/lib/peran";
import { bersihNisn } from "@/lib/akun-pusat";

const S = Number(process.env.SCHOOL_ID ?? 1);
const tglValid = (t: string) => /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t));

export async function simpanPeriode(_p: { pesan: string; ok: boolean } | null, fd: FormData) {
  await wajibAdmin();
  const ta = String(fd.get("ta_mulai") ?? ""), smt = String(fd.get("semester_mulai") ?? "");
  if (!tglValid(ta) || !tglValid(smt)) return { ok: false, pesan: "Isi kedua tanggal." };
  if (smt < ta) return { ok: false, pesan: "Awal semester tidak boleh sebelum awal tahun ajaran." };
  const { error } = await bkAdmin().from("pengaturan_sekolah").update({ ta_mulai: ta, semester_mulai: smt }).eq("school_id", S);
  if (error) return { ok: false, pesan: error.message.includes("ta_mulai") ? "Kolom belum ada. Jalankan docs/bk_kehadiran_impor.sql di Supabase BK." : error.message };
  revalidatePath("/kehadiran"); revalidatePath("/");
  return { ok: true, pesan: "Tanggal periode tersimpan." };
}

export type BarisHadir = { nisn: string; tanggal: string; status: string; terlambat: boolean };
export type HasilImpor = { masuk: number; nisnTakDikenal: string[]; tanggalSalah: number; statusSalah: number; galat?: string };

const STATUS: Record<string, string> = { hadir: "hadir", h: "hadir", sakit: "sakit", s: "sakit", izin: "izin", i: "izin", ijin: "izin", alpa: "alpa", alpha: "alpa", a: "alpa", tanpa: "alpa" };

/** Menerima satu bagian (maks. ~500 baris) dari berkas; dipanggil berulang oleh halaman. */
export async function imporBagian(baris: BarisHadir[]): Promise<HasilImpor> {
  await wajibAdmin();
  const hasil: HasilImpor = { masuk: 0, nisnTakDikenal: [], tanggalSalah: 0, statusSalah: 0 };
  try {
    const admin = bkAdmin();
    const nisnSet = [...new Set(baris.map((b) => bersihNisn(b.nisn)).filter(Boolean))];
    const peta = new Map<string, number>();
    for (let i = 0; i < nisnSet.length; i += 200) {
      const { data, error } = await admin.from("murid").select("id,nisn").eq("school_id", S).in("nisn", nisnSet.slice(i, i + 200));
      if (error) throw new Error(error.message);
      (data ?? []).forEach((m: any) => peta.set(bersihNisn(m.nisn), m.id));
    }
    const unik = new Map<string, any>();
    const tak = new Set<string>();
    for (const b of baris) {
      const n = bersihNisn(b.nisn), id = peta.get(n);
      if (!id) { if (n) tak.add(n); continue; }
      const st = STATUS[String(b.status).trim().toLowerCase()];
      if (!tglValid(b.tanggal)) { hasil.tanggalSalah++; continue; }
      if (!st) { hasil.statusSalah++; continue; }
      unik.set(`${id}|${b.tanggal}`, { school_id: S, murid_id: id, tanggal: b.tanggal, status: st, terlambat: !!b.terlambat });
    }
    const rows = [...unik.values()];
    if (rows.length) {
      const { error } = await admin.from("kehadiran_harian").upsert(rows, { onConflict: "murid_id,tanggal" });
      if (error) throw new Error(error.message.includes("no unique") ? "Jalankan docs/bk_kehadiran_impor.sql di Supabase BK terlebih dahulu." : error.message);
    }
    hasil.masuk = rows.length; hasil.nisnTakDikenal = [...tak].slice(0, 50);
  } catch (e: any) { hasil.galat = e?.message ?? "Gagal mengimpor"; }
  return hasil;
}

// ---------- Sinkron dari AJuN ----------
import { sinkronRentang, type HasilSinkron } from "./sinkron";
import { ajunSiap } from "@/lib/ajun";

export async function sinkronAjun(awal: string, akhir: string): Promise<HasilSinkron> {
  await wajibAdmin();
  if (!ajunSiap()) return { tanggal: [awal, akhir], baris: 0, hariKelas: 0, belumCocok: [], jumlahBelumCocok: 0, galat: "Variabel AJUN_URL, AJUN_ANON_KEY, dan AJUN_SCHOOL_ID belum diisi di server." };
  if (!tglValid(awal) || !tglValid(akhir) || akhir < awal) return { tanggal: [awal, akhir], baris: 0, hariKelas: 0, belumCocok: [], jumlahBelumCocok: 0, galat: "Rentang tanggal tidak valid." };
  return sinkronRentang(awal, akhir);
}
