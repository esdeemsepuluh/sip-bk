import { bkAdmin } from "@/lib/supabase/admin";
import { Avatar } from "@/app/Avatar";

type Orang = { nama: string; masterId: string | null; versi: number; peran: string };
const ambil = (g: any, peran: string): Orang | null => (g?.nama ? { nama: g.nama, masterId: g.master_guru_id ?? null, versi: g.foto_versi ?? 0, peran } : null);
const GURU = "guru:guru_id(nama,master_guru_id,foto_versi)";

// Kartu "Guru pendampingmu": guru BK, wali kelas, dan guru wali dengan foto agar siswa mudah mengenali.
// Diambil dengan akses server, tetapi dibatasi pada id murid milik pengguna yang sedang login (dari BerandaSiswa).
export async function PendampingSaya({ muridId }: { muridId: number }) {
  const adm = bkAdmin();
  const { data: mr } = await adm.from("murid").select("rombel_id").eq("id", muridId).maybeSingle();
  const rombelId = mr?.rombel_id as number | null | undefined;
  const [gw, wk, bk] = await Promise.all([
    adm.from("guru_wali_murid").select(GURU).eq("murid_id", muridId),
    rombelId ? adm.from("rombel").select("guru:wali_kelas_guru_id(nama,master_guru_id,foto_versi)").eq("id", rombelId).maybeSingle() : Promise.resolve({ data: null as any }),
    rombelId ? adm.from("penugasan_bk").select(GURU).eq("rombel_id", rombelId).eq("aktif", true) : Promise.resolve({ data: [] as any[] }),
  ]);
  const daftar = [
    ...((bk.data ?? []) as any[]).map((x) => ambil(x.guru, "Guru BK")),
    ambil((wk.data as any)?.guru, "Wali kelas"),
    ...((gw.data ?? []) as any[]).map((x) => ambil(x.guru, "Guru wali")),
  ].filter((x): x is Orang => !!x);
  if (daftar.length === 0) return null;
  return (
    <section aria-label="Guru pendampingmu" style={{ background: "var(--putih)", border: "1px solid var(--garis)", borderRadius: 14, padding: ".9rem 1rem", margin: "0 0 1rem" }}>
      <div className="judul-kartu" style={{ marginBottom: ".6rem" }}>Guru pendampingmu</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: ".9rem 1.4rem" }}>
        {daftar.map((o, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: ".6rem" }}>
            <Avatar jenis="guru" id={o.masterId} versi={o.versi} nama={o.nama} ukuran={52} />
            <div style={{ lineHeight: 1.3 }}><strong>{o.nama}</strong><br /><small>{o.peran}</small></div>
          </div>
        ))}
      </div>
    </section>
  );
}
