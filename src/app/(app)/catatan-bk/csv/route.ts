import { NextResponse } from "next/server";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { JENIS_LAYANAN } from "@/lib/layanan";

// Unduhan jurnal bulanan: SENGAJA tanpa kolom catatan rahasia
export async function GET(req: Request) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("guru_bk")) return NextResponse.redirect(new URL("/", req.url));
  const b = new URL(req.url).searchParams.get("bulan") ?? "";
  if (!/^\d{4}-\d{2}$/.test(b)) return NextResponse.redirect(new URL("/catatan-bk", req.url));
  const [th, bl] = b.split("-").map(Number);
  const akhir = bl === 12 ? `${th + 1}-01-01` : `${th}-${String(bl + 1).padStart(2, "0")}-01`;
  const { data } = await (await bkServer()).from("catatan_bk")
    .select("tiket_id,jenis_layanan,tanggal_layanan,durasi_menit,identifikasi,tindakan,tindak_lanjut,murid:murid_id(nama,rombel:rombel_id(nama))")
    .gte("tanggal_layanan", `${b}-01`).lt("tanggal_layanan", akhir).order("tanggal_layanan").limit(5000);
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const baris = [["Tanggal", "Nama siswa", "Kelas", "Jenis layanan", "Cara", "Durasi (menit)", "Identifikasi", "Tindakan", "Tindak lanjut"].map(q).join(",")];
  (data ?? []).forEach((r: any) => baris.push([r.tanggal_layanan, r.murid?.nama, r.murid?.rombel?.nama, JENIS_LAYANAN[r.jenis_layanan] ?? r.jenis_layanan,
    r.tiket_id ? "Daring" : "Langsung", r.durasi_menit, r.identifikasi, r.tindakan, r.tindak_lanjut].map(q).join(",")));
  return new NextResponse("\uFEFF" + baris.join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="jurnal-layanan-bk-${b}.csv"`, "Cache-Control": "no-store" },
  });
}
