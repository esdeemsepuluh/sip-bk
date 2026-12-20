import type { MetadataRoute } from "next";

// Naikkan nilai ini setiap kali berkas ikon di public/brand diganti, agar ikon aplikasi terpasang (PWA) ikut diperbarui.
const V = "20261220";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SIP-BK SMK Negeri 10 Semarang",
    short_name: "SIP-BK",
    description: "Sistem Informasi & Pelayanan Bimbingan Konseling",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f5fa",
    theme_color: "#2a2470",
    icons: [
      { src: `/brand/icon-192.png?v=${V}`, sizes: "192x192", type: "image/png" },
      { src: `/brand/icon-512.png?v=${V}`, sizes: "512x512", type: "image/png" },
      { src: `/brand/icon-maskable-512.png?v=${V}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
