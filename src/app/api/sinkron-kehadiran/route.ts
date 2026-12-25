import { NextResponse } from "next/server";
import { sinkronRentang } from "@/app/(app)/kehadiran/sinkron";
import { arsipOtomatis } from "@/lib/arsip-hadir";
import { ajunSiap, tanggalWib } from "@/lib/ajun";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

// Dipanggil Vercel Cron (header Authorization: Bearer CRON_SECRET). Menyinkronkan 3 hari terakhir.
export async function GET(req: Request) {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia || req.headers.get("authorization") !== `Bearer ${rahasia}`) return NextResponse.json({ ok: false }, { status: 401 });
  if (!ajunSiap()) return NextResponse.json({ ok: false, galat: "AJUN_* belum diatur" }, { status: 400 });
  const akhir = tanggalWib();
  const awal = new Date(Date.parse(akhir) - 3 * 86400000).toISOString().slice(0, 10);
  const h = await sinkronRentang(awal, akhir);
  const galatArsip = await arsipOtomatis().then(() => null, (e) => String(e?.message ?? e));
  return NextResponse.json({ ok: !h.galat && !galatArsip, galatArsip, ...h }, { status: h.galat ? 500 : 200 });
}
