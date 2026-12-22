import { NextResponse } from "next/server";
import { sinkronFotoVersiSemua } from "@/lib/foto/sinkron";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

// Dipanggil Vercel Cron (header Authorization: Bearer CRON_SECRET): menyamakan versi foto dengan Data Induk
// agar foto yang diunggah dari aplikasi lain (SiMGuWa/SIMEKS) otomatis tampil di SIP-BK.
export async function GET(req: Request) {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia || req.headers.get("authorization") !== `Bearer ${rahasia}`) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const h = await sinkronFotoVersiSemua();
    return NextResponse.json({ ok: true, ...h });
  } catch (e) {
    return NextResponse.json({ ok: false, galat: e instanceof Error ? e.message : "Sinkron foto gagal." }, { status: 500 });
  }
}
