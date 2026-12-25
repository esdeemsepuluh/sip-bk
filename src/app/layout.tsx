import { FotoZoom } from '@/components/foto-zoom'
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";

const judul = Bricolage_Grotesque({ subsets: ["latin"], variable: "--f-judul", weight: ["500", "600", "700"] });
const isi = Figtree({ subsets: ["latin"], variable: "--f-isi" });

export const metadata: Metadata = {
  title: { default: "SIP-BK | SMK Negeri 10 Semarang", template: "%s | SIP-BK" },
  description: "Sistem Informasi & Pelayanan Bimbingan Konseling SMK Negeri 10 Semarang",
  applicationName: "SIP-BK",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/favicon.ico" }, { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "SIP-BK", statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#2a2470" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${judul.variable} ${isi.variable}`}>
      <body>{children}<FotoZoom /></body>
    </html>
  );
}
