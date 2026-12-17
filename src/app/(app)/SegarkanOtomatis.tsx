"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Memuat ulang data server tiap beberapa detik selama halaman terlihat, tanpa mengosongkan layar.
export function SegarkanOtomatis({ detik = 30 }: { detik?: number }) {
  const router = useRouter();
  useEffect(() => {
    const segar = () => { if (document.visibilityState === "visible") router.refresh(); };
    const t = setInterval(segar, detik * 1000);
    document.addEventListener("visibilitychange", segar);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", segar); };
  }, [router, detik]);
  return null;
}
