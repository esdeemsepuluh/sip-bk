import type { MetadataRoute } from "next";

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
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
