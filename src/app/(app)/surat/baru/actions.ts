"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";
import { ALASAN, HAL, type IsiSurat, type JenisSurat } from "@/lib/surat";

const S = Number(process.env.SCHOOL_ID ?? 1);
const JENIS: JenisSurat[] = ["sp1", "sp2", "sp3", "panggilan_ortu"];

export async function buatSurat(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  const jenis = String(fd.get("jenis")) as JenisSurat;
  const muridId = Number(fd.get("murid_id")), sanksiId = Number(fd.get("sanksi_id")) || null;
  const balik = (e: string): never => redirect(`/surat/baru?${sanksiId ? `sanksi=${sanksiId}` : `murid=${muridId}`}&e=${encodeURIComponent(e)}`);
  if (!JENIS.includes(jenis) || !muridId) redirect("/surat");
  const tgl = String(fd.get("tanggal") ?? ""), wkt = String(fd.get("waktu") ?? "");
  if (!tgl || !wkt) balik("Isi tanggal dan jam pertemuan.");

  const sb = await bkServer();
  const [{ data: m }, { data: ps }, { data: surat }] = await Promise.all([
    sb.from("murid").select("id,nama,nisn,rombel:rombel_id(nama,wk:wali_kelas_guru_id(nama))").eq("id", muridId).maybeSingle(),
    sb.from("pengaturan_sekolah").select("tahun_ajaran_aktif").eq("school_id", S).maybeSingle(),
    sb.from("pengaturan_surat").select("*").eq("school_id", S).maybeSingle(),
  ]);
  if (!m || !ps || !surat) balik("Data siswa atau pengaturan surat tidak ditemukan.");
  const ta = ps!.tahun_ajaran_aktif;
  const [{ data: poin }, { data: tahapAll }, { data: pel }] = await Promise.all([
    sb.from("v_poin_murid").select("total_poin").eq("murid_id", muridId).maybeSingle(),
    sb.from("tahap_sanksi").select("poin_min,nama_tahap").eq("school_id", S).order("poin_min"),
    sb.from("pelanggaran_murid").select("tanggal,poin,tt:tata_tertib_id(uraian)").eq("murid_id", muridId).neq("status", "dibatalkan")
      .or(`tahun_ajaran.eq.${ta},seumur_hidup.eq.true`).order("tanggal").limit(30),
  ]);
  const total = Number(poin?.total_poin ?? 0);
  const tahap = [...(tahapAll ?? [])].reverse().find((t: any) => t.poin_min <= total);
  const kode = String(fd.get("alasan") ?? "lain");
  const rm: any = (m as any).rombel;
  const isi: IsiSurat = {
    siswa: { nama: m!.nama, nisn: m!.nisn, rombel: rm?.nama ?? "-", wali_kelas: rm?.wk?.nama ?? null },
    ta, total_poin: total, tahap: tahap ? { nama: tahap.nama_tahap, poin_min: tahap.poin_min } : null,
    pelanggaran: (pel ?? []).map((p: any) => ({ tanggal: p.tanggal, uraian: p.tt?.uraian ?? "-", poin: p.poin })),
    alasan_teks: kode === "lain" ? String(fd.get("alasan_bebas") ?? "").trim() : ALASAN[kode]?.teks ?? "",
    menemui: String(fd.get("menemui") ?? "Guru BK"), catatan: String(fd.get("catatan") ?? "").trim(),
  };
  if (jenis === "panggilan_ortu" && !isi.alasan_teks) balik("Tuliskan alasan pemanggilan.");

  const kepala = fd.get("ttd") !== "lain";
  const { data: baru, error } = await sb.from("surat_keluar").insert({
    school_id: S, jenis, murid_id: muridId, sanksi_id: sanksiId, hal: HAL[jenis], isi,
    jadwal_hadir: `${tgl}T${wkt}:00+07:00`, tempat: String(fd.get("tempat") ?? surat!.tempat_default),
    penandatangan_jabatan: kepala ? surat!.kepala_jabatan : String(fd.get("ttd_jabatan") ?? ""),
    penandatangan_nama: kepala ? surat!.kepala_nama : String(fd.get("ttd_nama") ?? ""),
    penandatangan_nip: kepala ? surat!.kepala_nip : String(fd.get("ttd_nip") ?? "") || null,
    dibuat_oleh: sesi!.user.id,
  }).select("id").single();
  if (error || !baru) balik("Surat belum dapat diterbitkan: jenis surat ini di luar kewenangan Anda atau data belum lengkap.");
  redirect(`/surat/${baru!.id}`);
}
