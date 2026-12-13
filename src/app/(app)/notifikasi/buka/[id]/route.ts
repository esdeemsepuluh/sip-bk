import { NextResponse } from "next/server";
import { bkServer } from "@/lib/supabase/server";

// Menandai dibaca lalu membuka halaman tujuan (hanya alamat internal)
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await bkServer();
  await sb.from("notifikasi").update({ dibaca_pada: new Date().toISOString() }).eq("id", Number(id)).is("dibaca_pada", null);
  const { data } = await sb.from("notifikasi").select("tautan").eq("id", Number(id)).maybeSingle();
  const t = data?.tautan;
  const aman = t && t.startsWith("/") && !t.startsWith("//") ? t : "/notifikasi";
  return NextResponse.redirect(new URL(aman, req.url));
}
