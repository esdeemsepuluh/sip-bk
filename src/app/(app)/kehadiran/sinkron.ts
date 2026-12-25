import { bkAdmin } from "@/lib/supabase/admin";
import { bersihNisn } from "@/lib/akun-pusat";
import { ajunSemua, ajunSekolah, jadikanLaporan, normNama, sudahLewatKesimpulan, statusMurid, type Presensi } from "@/lib/ajun";

const S = Number(process.env.SCHOOL_ID ?? 1);
export type HasilSinkron = { tanggal: [string, string]; baris: number; hariKelas: number; belumCocok: string[]; jumlahBelumCocok: number; galat?: string };

async function semuaBk(admin: any, tabel: string, kolom: string) {
  const out: any[] = [];
  for (let d = 0; ; d += 1000) {
    const { data, error } = await admin.from(tabel).select(kolom).eq("school_id", S).order("id").range(d, d + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Menyalin status harian dari AJuN ke kehadiran_harian untuk rentang tanggal (sebaiknya <= 7 hari per panggilan). */
export async function sinkronRentang(awal: string, akhir: string): Promise<HasilSinkron> {
  const hasil: HasilSinkron = { tanggal: [awal, akhir], baris: 0, hariKelas: 0, belumCocok: [], jumlahBelumCocok: 0 };
  try {
    const admin = bkAdmin();
    const sid = ajunSekolah();
    const [mAj, mBk, rb, presensi, konf, klsPkl, mPkl] = await Promise.all([
      ajunSemua(`murid?select=*&school_id=eq.${sid}`, "id"),
      semuaBk(admin, "murid", "id,nama,nisn,rombel_id,status,ajun_id,master_murid_id"),
      admin.from("rombel").select("id,nama").eq("school_id", S).limit(1000),
      ajunSemua(`presensi?select=kelas_id,tanggal,records,jam_ke,created_at&school_id=eq.${sid}&tanggal=gte.${awal}&tanggal=lte.${akhir}`, "created_at"),
      ajunSemua(`rekap_konfirmasi?select=*&school_id=eq.${sid}&tanggal=gte.${awal}&tanggal=lte.${akhir}`, "id").catch(() => []),
      ajunSemua(`kelas_pkl?select=*&school_id=eq.${sid}`).catch(() => []),
      ajunSemua(`murid_pkl?select=*&school_id=eq.${sid}`).catch(() => []),
    ]);
    const namaRombel = new Map<number, string>((rb.data ?? []).map((r: any) => [r.id, r.nama]));

    // ---- pemetaan murid AJuN -> murid BK: NISN bila ada, jika tidak nama (+ kelas) ----
    const bkAktif = mBk.filter((m: any) => m.status === "aktif");
    const perNisn = new Map(bkAktif.filter((m: any) => bersihNisn(m.nisn)).map((m: any) => [bersihNisn(m.nisn), m]));
    const perNama = new Map<string, any[]>();
    bkAktif.forEach((m: any) => { const k = normNama(m.nama); perNama.set(k, [...(perNama.get(k) ?? []), m]); });
    const petaAjBk = new Map<string, any>();
    const idBkPakai = new Map<string, string>(bkAktif.filter((m: any) => m.ajun_id).map((m: any) => [String(m.ajun_id), m.id]));
    const tanpaCocok: string[] = [];
    for (const a of mAj) {
      if (a.status === "nonaktif") continue;
      let hit: any = a.master_murid_id ? bkAktif.find((m: any) => m.master_murid_id === a.master_murid_id) ?? null : null;
      const nisn = bersihNisn(a.nisn ?? a.nis ?? "");
      if (!hit && nisn) hit = perNisn.get(nisn) ?? null;
      if (!hit) {
        const k = perNama.get(normNama(a.nama)) ?? [];
        hit = k.length === 1 ? k[0] : k.find((m: any) => normNama(namaRombel.get(m.rombel_id) ?? "") === normNama(a.kelas ?? "")) ?? null;
      }
      if (hit) petaAjBk.set(String(a.id), hit); else tanpaCocok.push(`${a.nama} (${a.kelas ?? "-"})`);
    }
    hasil.jumlahBelumCocok = tanpaCocok.length; hasil.belumCocok = tanpaCocok.slice(0, 40);
    // simpan ajun_id pada murid BK (hanya yang berubah)
    for (const [aid, m] of petaAjBk) if (String(m.ajun_id ?? "") !== aid && idBkPakai.get(aid) !== m.id) await admin.from("murid").update({ ajun_id: aid }).eq("id", m.id);

    // ---- hitung status per murid per tanggal ----
    const pklMurid = (id: string, iso: string) => mPkl.some((p: any) => String(p.murid_id) === id && String(p.tanggal_mulai).slice(0, 10) <= iso && (!p.tanggal_selesai || String(p.tanggal_selesai).slice(0, 10) >= iso));
    const pklKelas = (id: string, iso: string) => klsPkl.some((p: any) => String(p.kelas_id) === id && p.tanggal_mulai <= iso && (!p.tanggal_selesai || p.tanggal_selesai >= iso));
    const konfMap = new Map(konf.map((k: any) => [`${k.murid_id}|${String(k.tanggal).slice(0, 10)}`, k.ubah_ke]));
    const grup = new Map<string, Presensi[]>();
    (presensi as Presensi[]).forEach((r) => { const k = `${r.kelas_id}|${r.tanggal}`; grup.set(k, [...(grup.get(k) ?? []), r]); });
    const rows: any[] = [];
    for (const [k, rs] of grup) {
      const [kelasId, iso] = k.split("|");
      if (pklKelas(kelasId, iso)) continue;
      hasil.hariKelas++;
      const lap = jadikanLaporan(rs), lewat = sudahLewatKesimpulan(iso);
      const idMurid = new Set<string>();
      lap.forEach((l) => l.peta.forEach((_, id) => idMurid.add(id)));
      for (const id of idMurid) {
        const bk = petaAjBk.get(id); if (!bk || pklMurid(id, iso)) continue;
        const st = statusMurid(lap, id, lewat, konfMap.get(`${id}|${iso}`));
        if (st.st === "N" || st.st === "W") continue;               // belum disimpulkan
        rows.push({ school_id: S, murid_id: bk.id, tanggal: iso, status: st.st === "H" ? "hadir" : st.st === "S" ? "sakit" : st.st === "I" ? "izin" : "alpa", terlambat: st.terlambat });
      }
    }
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await admin.from("kehadiran_harian").upsert(rows.slice(i, i + 500), { onConflict: "murid_id,tanggal" });
      if (error) throw new Error(error.message);
    }
    hasil.baris = rows.length;
    await admin.from("pengaturan_sekolah").update({ ajun_sync_pada: new Date().toISOString() }).eq("school_id", S);
  } catch (e: any) { hasil.galat = e?.message ?? "Gagal sinkron"; }
  return hasil;
}
