"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ambilSesi, modeTersedia, type Mode } from "@/lib/peran";

export async function gantiMode(fd: FormData) {
  const sesi = await ambilSesi();
  if (!sesi) redirect("/login");
  const mode = String(fd.get("mode")) as Mode;
  if (modeTersedia(sesi!.peran).includes(mode)) {
    (await cookies()).set("peran_aktif", mode, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30,
    });
  }
  redirect("/");
}
