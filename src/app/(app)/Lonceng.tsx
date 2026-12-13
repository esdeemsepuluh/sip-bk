"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

// Titik merah pada ikon lonceng; jumlah diperbarui otomatis tiap 60 detik.
export function Lonceng({ awal }: { awal: number }) {
  const [n, setN] = useState(awal);
  useEffect(() => {
    const t = setInterval(async () => {
      try { const r = await fetch("/api/notif/jumlah", { cache: "no-store" }); if (r.ok) setN((await r.json()).n); } catch {}
    }, 60000);
    return () => clearInterval(t);
  }, []);
  return (
    <Link href="/notifikasi" className="lonceng" aria-label={n > 0 ? `Notifikasi, ${n} belum dibaca` : "Notifikasi"}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" />
      </svg>
      {n > 0 && <span className="titik">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}
