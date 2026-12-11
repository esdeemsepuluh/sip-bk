"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";

const S = Number(process.env.SCHOOL_ID ?? 1);

export async function catatPelanggaran(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  const rombel = String(fd.get("rombel") ?? "");
  const balik = (q: string): never => redirect(`/pelanggaran?rombel=${rombel}&${q}`);
  const ids = fd.getAll("murid").map(Number).filter(Boolean);
  const tt = Number(fd.get("tt"));
  const tanggal = String(fd.get("tanggal") ?? "");
  if (!ids.length) balik("e=" + encodeURIComponent("Pilih minimal satu siswa."));
  if (!tt || !tanggal) balik("e=" + encodeURIComponent("Pilih jenis pelanggaran dan tanggal."));

  const sb = await bkServer();
  const { data, error } = await sb.from("pelanggaran_murid").insert(
    ids.map((m) => ({
      school_id: S, murid_id: m, tata_tertib_id: tt, tanggal, poin: 0,   // poin diisi ulang oleh database dari tata tertib
      catatan: String(fd.get("catatan") ?? "").trim() || null, dicatat_oleh: sesi!.user.id,
    }))
  ).select("id");
  if (error) balik("e=" + encodeURIComponent("Tidak dapat mencatat: jenis ini atau siswa ini di luar kewenangan Anda, atau jenis tidak aktif."));

  // Beri tahu bila ada siswa yang mencapai tahap sanksi karena pencatatan ini
  const { data: sm } = await sb.from("sanksi_murid")
    .select("murid:murid_id(nama), tahap:tahap_id(nama_tahap)")
    .in("sumber_pelanggaran_id", (data ?? []).map((x: any) => x.id));
  const info = (sm ?? []).map((x: any) => `${x.murid?.nama}: ${x.tahap?.nama_tahap}`).join("; ");
  balik(`ok=${ids.length}` + (info ? "&n=" + encodeURIComponent(info) : ""));
}
