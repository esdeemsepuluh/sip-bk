"use server";
import { bkServer } from "@/lib/supabase/server";
import { ajunSatu, ajunSiap, ajunSekolah, pencariKelas, jadikanLaporan, statusMurid, sudahLewatKesimpulan, tanggalWib, wib, type Presensi, type StatusHari } from "@/lib/ajun";

const S = Number(process.env.SCHOOL_ID ?? 1);
export type HariIni = { tersedia: boolean; tanggal: string; st?: StatusHari | "PKL"; terlambat?: boolean; jam?: Record<number, string>; diperbarui?: string; galat?: string };

/** Status kehadiran siswa yang sedang masuk untuk hari ini, dibaca langsung dari AJuN (dipanggil berkala oleh kartu kehadiran). */
export async function kehadiranHariIni(): Promise<HariIni> {
  const tanggal = tanggalWib();
  if (!ajunSiap()) return { tersedia: false, tanggal };
  try {
    const sb = await bkServer();
    const { data: m } = await sb.from("murid").select("id,nama,nisn,master_murid_id,ajun_id").eq("school_id", S).limit(1).maybeSingle();
    if (!m) return { tersedia: false, tanggal };
    const sid = ajunSekolah();
    const cari = m.master_murid_id ? `master_murid_id=eq.${encodeURIComponent(m.master_murid_id)}` : `id=eq.${encodeURIComponent(String(m.ajun_id ?? 0))}`;
    let [aj] = await ajunSatu(`murid?select=*&${cari}&school_id=eq.${sid}&limit=1`);
    if (!aj && m.ajun_id) [aj] = await ajunSatu(`murid?select=*&id=eq.${encodeURIComponent(String(m.ajun_id))}&school_id=eq.${sid}&limit=1`);
    if (!aj) return { tersedia: false, tanggal };
    const id = encodeURIComponent(String(aj.id));
    const kelasId = (await pencariKelas(sid))(aj);
    if (!kelasId) return { tersedia: false, tanggal };
    const [rows, pkl, klsPkl] = await Promise.all([
      ajunSatu(`presensi?select=kelas_id,tanggal,records,jam_ke,created_at&school_id=eq.${sid}&kelas_id=eq.${encodeURIComponent(kelasId)}&tanggal=eq.${tanggal}&limit=200`),
      ajunSatu(`murid_pkl?select=tanggal_mulai,tanggal_selesai&school_id=eq.${sid}&murid_id=eq.${id}`).catch(() => []),
      ajunSatu(`kelas_pkl?select=tanggal_mulai,tanggal_selesai&school_id=eq.${sid}&kelas_id=eq.${encodeURIComponent(kelasId)}`).catch(() => []),
    ]);
    const dalam = (p: any) => String(p.tanggal_mulai).slice(0, 10) <= tanggal && (!p.tanggal_selesai || String(p.tanggal_selesai).slice(0, 10) >= tanggal);
    const diperbarui = wib().toISOString().slice(11, 16);
    if ([...pkl, ...klsPkl].some(dalam)) return { tersedia: true, tanggal, st: "PKL", diperbarui };
    const konf = await ajunSatu(`rekap_konfirmasi?select=ubah_ke&school_id=eq.${sid}&murid_id=eq.${id}&tanggal=eq.${tanggal}&limit=1`).catch(() => []);
    const r = statusMurid(jadikanLaporan(rows as Presensi[]), String(aj.id), sudahLewatKesimpulan(tanggal), konf[0]?.ubah_ke);
    return { tersedia: true, tanggal, st: r.st, terlambat: r.terlambat, jam: r.jam, diperbarui };
  } catch (e: any) { return { tersedia: false, tanggal, galat: e?.message }; }
}
