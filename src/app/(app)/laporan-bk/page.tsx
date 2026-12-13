import { LaporanView } from "../laporan/LaporanView";
export default async function LaporanBk({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string }> }) {
  return <LaporanView dasar="/laporan-bk" params={await searchParams} />;
}
