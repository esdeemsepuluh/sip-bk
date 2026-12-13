import { NextResponse } from "next/server";
import { bkServer } from "@/lib/supabase/server";
import { urlWa } from "@/lib/wa";

// Menyiapkan tautan WhatsApp (wa.me) dari draf pesan; pengguna sendiri yang menekan kirim.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await bkServer();
  const { data: n } = await sb.from("notifikasi").select("wa_ke,wa_pesan").eq("id", Number(id)).maybeSingle();
  if (!n?.wa_ke || !n.wa_pesan) return NextResponse.redirect(new URL("/notifikasi", req.url));
  const { data: k } = await sb.from("kontak_wa").select("no_wa").eq("user_id", n.wa_ke).maybeSingle();
  if (!k) return NextResponse.redirect(new URL("/notifikasi?e=no_wa", req.url));
  const sekarang = new Date().toISOString();
  await sb.from("notifikasi").update({ wa_dikirim_pada: sekarang, dibaca_pada: sekarang }).eq("id", Number(id));
  return NextResponse.redirect(urlWa(k.no_wa, n.wa_pesan));
}
