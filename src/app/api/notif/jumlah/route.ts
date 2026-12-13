import { NextResponse } from "next/server";
import { bkServer } from "@/lib/supabase/server";

export async function GET() {
  const sb = await bkServer();
  const { count } = await sb.from("notifikasi").select("id", { count: "exact", head: true }).is("dibaca_pada", null);
  return NextResponse.json({ n: count ?? 0 }, { headers: { "Cache-Control": "no-store" } });
}
