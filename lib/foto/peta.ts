// Mengambil data foto murid (master_murid_id dan foto_versi) untuk daftar id murid, per kelompok kecil.
export async function petaFotoMurid(sb: any, ids: number[]): Promise<Map<number, { master_murid_id: string | null; foto_versi: number }>> {
  const hasil = new Map<number, { master_murid_id: string | null; foto_versi: number }>();
  const unik = [...new Set(ids)].filter((x) => x != null);
  for (let i = 0; i < unik.length; i += 150) {
    const { data } = await sb.from("murid").select("id,master_murid_id,foto_versi").in("id", unik.slice(i, i + 150));
    for (const m of data ?? []) hasil.set(m.id, { master_murid_id: m.master_murid_id ?? null, foto_versi: m.foto_versi ?? 0 });
  }
  return hasil;
}
