import type { Metadata } from "next";
import { Newsreader, Public_Sans } from "next/font/google";
import "./globals.css";

const judul = Newsreader({ subsets: ["latin"], variable: "--f-judul", weight: ["500", "600"] });
const isi = Public_Sans({ subsets: ["latin"], variable: "--f-isi" });

export const metadata: Metadata = { title: "SIP-BK | SMK Negeri 10 Semarang", description: "Sistem Informasi & Pelayanan Bimbingan Konseling" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${judul.variable} ${isi.variable}`}>
      <body>{children}</body>
    </html>
  );
}
