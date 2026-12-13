import { LaporanView } from "./LaporanView";
export default async function Laporan({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string }> }) {
  return <LaporanView dasar="/laporan" params={await searchParams} />;
}
