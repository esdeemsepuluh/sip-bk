"use server";
import { redirect } from "next/navigation";
import { bkServer } from "@/lib/supabase/server";
import { ambilSesi } from "@/lib/peran";
import type { Instrumen } from "@/lib/asesmen";

const S = Number(process.env.SCHOOL_ID ?? 1);

export async function kirimAsesmen(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const pid = Number(fd.get("penugasan"));
  const tolak = (e: string): never => redirect(`/asesmen/${pid}?e=${encodeURIComponent(e)}`);
  const sb = await bkServer();
  const { data: pen } = await sb.from("asesmen_penugasan").select("id,instrumen:instrumen_id(id,butir)").eq("id", pid).maybeSingle();
  const { data: m } = await sb.from("murid").select("id").eq("user_id", sesi!.user.id).maybeSingle();
  if (!pen || !m) redirect("/asesmen");
  const ins = (pen as any).instrumen as Pick<Instrumen, "id" | "butir">;
  const jawaban: Record<string, number> = {};
  for (const b of ins.butir) {
    const v = Number(fd.get(`b_${b.no}`));
    if (!v) tolak("Masih ada pernyataan yang belum dijawab. Lengkapi semuanya ya.");
    jawaban[String(b.no)] = v;
  }
  const { data, error } = await sb.from("asesmen_hasil").insert({ school_id: S, murid_id: m!.id, instrumen_id: ins.id, penugasan_id: pid, jawaban }).select("id").single();
  if (error || !data) tolak(error?.message.includes("tidak sedang dibuka") ? "Asesmen ini sudah ditutup." : "Jawabanmu belum bisa dikirim. Coba lagi.");
  redirect(`/asesmen/hasil/${data!.id}`);
}
