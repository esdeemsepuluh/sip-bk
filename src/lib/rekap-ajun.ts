// Rekap ketidakhadiran per siswa, dihitung di server langsung dari tabel presensi AJuN (tanpa view dan tanpa ajun_id).
import { ajunSemua, ajunSekolah, ajunSiap, pencariKelas, jadikanLaporan, statusMurid, sudahLewatKesimpulan, normNama, type Presensi } from "@/lib/ajun";
import { bersihNisn } from "@/lib/akun-pusat";

export type SiswaBk = { id: number; nama: string; nisn?: string | null; master_murid_id?: string | null; ajun_id?: string | null; rombel?: string | null };
export type Hari = { tanggal: string; status: "hadir" | "sakit" | "izin" | "alpa"; terlambat: boolean; jamAlpa: number[] };
export type RekapSiswa = { cocok: boolean; hari: Hari[] };

/** Cocokkan siswa SIP-BK ke murid AJuN: master_murid_id, lalu NISN, lalu nama (+ kelas). */
function cocokkan(s: SiswaBk, daftar: any[]) {
  if (s.master_murid_id) { const x = daftar.find((a) => a.master_murid_id === s.master_murid_id); if (x) return x; }
  const nisn = bersihNisn(s.nisn ?? "");
  if (nisn) { const x = daftar.find((a) => bersihNisn(a.nisn ?? "") === nisn); if (x) return x; }
  const sama = daftar.filter((a) => normNama(a.nama) === normNama(s.nama));
  return sama.length === 1 ? sama[0] : sama.find((a) => normNama(a.kelas ?? "") === normNama(s.rombel ?? "")) ?? null;
}

export async function rekapAjun(siswa: SiswaBk[], dari: string, sampai: string): Promise<{ data: Map<number, RekapSiswa>; galat?: string }> {
  const data = new Map<number, RekapSiswa>(siswa.map((s) => [s.id, { cocok: false, hari: [] }]));
  if (!ajunSiap()) return { data, galat: "Sambungan AJuN belum diatur (AJUN_URL dan AJUN_ANON_KEY)." };
  try {
    const sid = ajunSekolah();
    const muridAj = (await ajunSemua(`murid?select=*&school_id=eq.${sid}`, "id")).filter((a) => a.status !== "nonaktif");
    const peta = siswa.map((s) => ({ s, a: cocokkan(s, muridAj) })).filter((x) => x.a);
    if (!peta.length) return { data };
    const kelasDari = await pencariKelas(sid);
    const idKelas = peta.map((x) => kelasDari(x.a));
    // Saring per kelas hanya bila semua kelas dikenali; jika tidak, ambil semua presensi pada rentang.
    const saring = idKelas.every(Boolean) ? `&kelas_id=in.(${[...new Set(idKelas as string[])].map(encodeURIComponent).join(",")})` : "";
    const [presensi, konf, klsPkl, mPkl] = await Promise.all([
      ajunSemua(`presensi?select=kelas_id,tanggal,records,jam_ke,created_at&school_id=eq.${sid}${saring}&tanggal=gte.${dari}&tanggal=lte.${sampai}`, "id"),
      ajunSemua(`rekap_konfirmasi?select=*&school_id=eq.${sid}&tanggal=gte.${dari}&tanggal=lte.${sampai}`, "id").catch(() => []),
      ajunSemua(`kelas_pkl?select=*&school_id=eq.${sid}`).catch(() => []),
      ajunSemua(`murid_pkl?select=*&school_id=eq.${sid}`).catch(() => []),
    ]);
    const perHari = new Map<string, Presensi[]>();
    for (const r of presensi as Presensi[]) { const k = String(r.tanggal).slice(0, 10); const g = perHari.get(k); if (g) g.push(r); else perHari.set(k, [r]); }
    const ubah = new Map(konf.map((k: any) => [`${k.murid_id}|${String(k.tanggal).slice(0, 10)}`, k.ubah_ke]));
    const dalam = (p: any, t: string) => String(p.tanggal_mulai).slice(0, 10) <= t && (!p.tanggal_selesai || String(p.tanggal_selesai).slice(0, 10) >= t);
    for (const x of peta) data.get(x.s.id)!.cocok = true;
    for (const [tanggal, rows] of perHari) {
      const lap = jadikanLaporan(rows), lewat = sudahLewatKesimpulan(tanggal);
      for (const { s, a } of peta) {
        const id = String(a.id);
        const kelasId = kelasDari(a) ?? "";
        if (klsPkl.some((p: any) => String(p.kelas_id) === kelasId && dalam(p, tanggal)) || mPkl.some((p: any) => String(p.murid_id) === id && dalam(p, tanggal))) continue;
        const r = statusMurid(lap, id, lewat, ubah.get(`${id}|${tanggal}`));
        if (r.st === "N" || r.st === "W") continue;
        data.get(s.id)!.hari.push({
          tanggal, terlambat: r.terlambat,
          status: r.st === "H" ? "hadir" : r.st === "S" ? "sakit" : r.st === "I" ? "izin" : "alpa",
          jamAlpa: Object.entries(r.jam).filter(([, v]) => v === "A").map(([j]) => Number(j)).sort((p, q) => p - q),
        });
      }
    }
    for (const v of data.values()) v.hari.sort((p, q) => q.tanggal.localeCompare(p.tanggal));
    return { data };
  } catch (e: any) { console.error("[rekap-ajun]", e); return { data, galat: e?.message ?? "Gagal membaca AJuN" }; }
}

export const jumlah = (h: Hari[]) => ({
  total: h.length, hadir: h.filter((x) => x.status === "hadir").length, sakit: h.filter((x) => x.status === "sakit").length,
  izin: h.filter((x) => x.status === "izin").length, alpa: h.filter((x) => x.status === "alpa").length, telat: h.filter((x) => x.terlambat).length,
});
