// Arsip ketidakhadiran per semester: disalin harian, dikunci otomatis 15 Desember (Gasal) dan 15 Juni (Genap).
import { after } from "next/server";
import { bkAdmin } from "@/lib/supabase/admin";
import { rekapAjun, type SiswaBk, type Hari, type RekapSiswa } from "@/lib/rekap-ajun";

const S = Number(process.env.SCHOOL_ID ?? 1);
export type Smt = "GASAL" | "GENAP";
export type Periode = { ta: string; smt: Smt; dari: string; sampai: string; kunci: string };
export const hariIniWib = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

export function periode(tahunAwal: number, smt: Smt): Periode {
  const ta = `${tahunAwal}-${tahunAwal + 1}`;
  return smt === "GASAL"
    ? { ta, smt, dari: `${tahunAwal}-07-01`, sampai: `${tahunAwal}-12-14`, kunci: `${tahunAwal}-12-15` }
    : { ta, smt, dari: `${tahunAwal + 1}-01-01`, sampai: `${tahunAwal + 1}-06-14`, kunci: `${tahunAwal + 1}-06-15` };
}
export function periodeKini(h = hariIniWib()): Periode {
  const th = Number(h.slice(0, 4));
  return Number(h.slice(5, 7)) >= 7 ? periode(th, "GASAL") : periode(th - 1, "GENAP");
}
/** Semester terakhir yang tanggal kuncinya sudah lewat. */
function jatuhTempo(h = hariIniWib()): Periode {
  const p = periodeKini(h), th = Number(p.ta.slice(0, 4));
  if (h >= p.kunci) return p;
  return p.smt === "GENAP" ? periode(th, "GASAL") : periode(th - 1, "GENAP");
}

async function sudahKunci(p: Periode) {
  const { data, error } = await bkAdmin().from("kehadiran_arsip").select("murid_id")
    .eq("school_id", S).eq("tahun_ajaran", p.ta).eq("semester", p.smt).eq("terkunci", true).limit(1);
  if (error) throw new Error(error.message);
  return !!data?.length;
}

async function semua(buat: () => any) {
  const out: any[] = [];
  for (let d = 0; ; d += 1000) {
    const { data, error } = await buat().range(d, d + 999);
    if (error) throw new Error(error.message);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

/** Salin satu semester dari AJuN. Data kosong atau lebih sedikit tidak pernah menimpa salinan lama. */
async function simpan(p: Periode, kunci: boolean) {
  const db = bkAdmin();
  const murid = await semua(() => db.from("murid").select("id,nama,nisn,master_murid_id,rombel:rombel_id(nama)").eq("school_id", S).eq("status", "aktif").order("id"));
  const siswa: SiswaBk[] = murid.map((m: any) => ({ ...m, rombel: m.rombel?.nama }));
  const { data, galat } = await rekapAjun(siswa, p.dari, p.sampai);
  if (galat) throw new Error(galat);
  const lama = await semua(() => db.from("kehadiran_arsip").select("murid_id,hari,terkunci").eq("school_id", S).eq("tahun_ajaran", p.ta).eq("semester", p.smt).order("murid_id"));
  const dulu = new Map(lama.map((x: any) => [Number(x.murid_id), x]));
  const baris = siswa.flatMap((s) => {
    const hari = data.get(s.id)!.hari, o: any = dulu.get(Number(s.id));
    if (!hari.length || o?.terkunci || (o && hari.length < o.hari.length)) return [];
    return [{ school_id: S, murid_id: s.id, tahun_ajaran: p.ta, semester: p.smt, nama: s.nama, rombel: s.rombel ?? null, hari, terkunci: false, disimpan_pada: new Date().toISOString() }];
  });
  for (let i = 0; i < baris.length; i += 200) {
    const { error } = await db.from("kehadiran_arsip").upsert(baris.slice(i, i + 200), { onConflict: "school_id,murid_id,tahun_ajaran,semester" });
    if (error) throw new Error(error.message);
  }
  if (kunci) {   // satu perintah: seluruh semester terkunci sekaligus, termasuk salinan yang tidak diperbarui
    const { error } = await db.from("kehadiran_arsip").update({ terkunci: true }).eq("school_id", S).eq("tahun_ajaran", p.ta).eq("semester", p.smt).eq("terkunci", false);
    if (error) throw new Error(error.message);
  }
  return baris.length;
}

/** Dipanggil jadwal harian: kunci semester yang jatuh tempo, lalu salin semester berjalan. */
export async function arsipOtomatis() {
  const tempo = jatuhTempo(), kini = periodeKini();
  if (!(await sudahKunci(tempo))) await simpan(tempo, true);
  if (hariIniWib() < kini.kunci) await simpan(kini, false);
}

export type Arsip = { data: Map<number, RekapSiswa>; galat?: string };

/** Semester terkunci dibaca dari arsip. Yang belum terkunci dibaca dari AJuN, dengan arsip sebagai cadangan. */
export async function ambilRekap(siswa: SiswaBk[], daftar: Periode[]): Promise<Arsip> {
  const hasil: Arsip = { data: new Map(siswa.map((s) => [s.id, { cocok: false, hari: [] as Hari[] }])) };
  if (!siswa.length) return hasil;
  const h = hariIniWib();
  // Cadangan bila jadwal harian tidak jalan: kunci setelah halaman terkirim.
  after(async () => { try { const t = jatuhTempo(); if (!(await sudahKunci(t))) await simpan(t, true); } catch (e) { console.error("[arsip]", e); } });
  for (const p of daftar) {
    if (p.dari > h) continue;
    const { data: rows, error } = await bkAdmin().from("kehadiran_arsip").select("murid_id,hari,terkunci")
      .eq("school_id", S).eq("tahun_ajaran", p.ta).eq("semester", p.smt).in("murid_id", siswa.map((s) => s.id));
    if (error) hasil.galat = `Arsip: ${error.message}`;
    const arsip = new Map((rows ?? []).map((x: any) => [Number(x.murid_id), x]));
    const kunci = await sudahKunci(p).catch(() => false);
    const live = kunci ? null : await rekapAjun(siswa, p.dari, p.sampai);
    if (live?.galat && !arsip.size) hasil.galat = live.galat;
    for (const s of siswa) {
      const a: any = arsip.get(Number(s.id)), l = live?.data.get(s.id), t = hasil.data.get(s.id)!;
      const hari: Hari[] = l && l.hari.length >= (a?.hari.length ?? 0) ? l.hari : a?.hari ?? [];
      t.cocok ||= !!(a || l?.cocok || kunci);
      t.hari.push(...hari);
    }
  }
  for (const v of hasil.data.values()) v.hari.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  return hasil;
}

/** Tahun ajaran lampau yang punya arsip. */
export async function tahunArsip(ids: number[]): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await semua(() => bkAdmin().from("kehadiran_arsip").select("tahun_ajaran").eq("school_id", S).in("murid_id", ids).order("tahun_ajaran").order("murid_id").order("semester")).catch(() => []);
  return [...new Set(rows.map((r: any) => r.tahun_ajaran as string))].filter((t) => t !== periodeKini().ta).reverse();
}

export function daftarPeriode(rentang: string): Periode[] {
  const kini = periodeKini();
  if (rentang === "semester") return [kini];
  const th = Number((rentang === "tahun" ? kini.ta : rentang).slice(0, 4));
  return [periode(th, "GASAL"), periode(th, "GENAP")];
}
