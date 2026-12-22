import { bkAdmin, masterAuthAdmin } from "@/lib/supabase/admin";
import { semua } from "@/lib/sync/master";

const S = Number(process.env.SCHOOL_ID ?? 1);

/** Menyalin foto_versi dari Data Induk ke SIP-BK (cerminan). Dipakai oleh jadwal otomatis. Mengembalikan jumlah data yang diperbarui. */
export async function sinkronFotoVersiSemua(): Promise<{ murid: number; guru: number }> {
  const admin = bkAdmin();
  const mdb = masterAuthAdmin().schema("master");
  const hasil = { murid: 0, guru: 0 };
  for (const [tabel, kolom] of [["murid", "master_murid_id"], ["guru", "master_guru_id"]] as const) {
    const master: { id: string; foto_versi: number | null }[] = [];
    for (let dari = 0; ; dari += 1000) {
      const { data, error } = await mdb.from(tabel).select("id,foto_versi").order("id").range(dari, dari + 999);
      if (error) throw new Error(`${tabel}: ${error.message}`);
      master.push(...((data ?? []) as any[]));
      if ((data ?? []).length < 1000) break;
    }
    if (master.length === 0) throw new Error(`Data Induk (${tabel}) kosong; sinkron foto dibatalkan.`);
    const versi = new Map(master.map((x) => [String(x.id), x.foto_versi ?? 0]));
    const bk = await semua(admin, tabel, `id,${kolom},foto_versi`, (q: any) => q.eq("school_id", S));
    const beda = bk.filter((b: any) => b[kolom] && versi.has(String(b[kolom])) && versi.get(String(b[kolom])) !== (b.foto_versi ?? 0));
    for (let i = 0; i < beda.length; i += 20) {
      await Promise.all(beda.slice(i, i + 20).map((b: any) => admin.from(tabel).update({ foto_versi: versi.get(String(b[kolom])) }).eq("id", b.id)));
    }
    hasil[tabel] = beda.length;
  }
  return hasil;
}
