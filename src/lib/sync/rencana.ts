import type { DataMaster } from "./master";

export type Selisih = {
  tabel: "murid" | "guru" | "rombel"; master_id: string; jenis: "baru" | "berubah" | "hilang";
  nama: string; detail?: string; status_master?: string;
};
export type BkState = { murid: any[]; guru: any[]; rombel: any[] };

const n = (v: unknown) => (v ?? null) as string | null;

export function susunRencana(m: DataMaster, bk: BkState) {
  const out: Selisih[] = [];
  const mm = new Map(m.murid.map((x) => [x.id, x]));
  const muridAktif = m.murid.filter((x) => x.status === "aktif");
  const bkMurid = new Map(bk.murid.map((x) => [x.master_murid_id, x]));

  for (const x of muridAktif) {
    const b = bkMurid.get(x.id);
    if (!b) out.push({ tabel: "murid", master_id: x.id, jenis: "baru", nama: x.nama });
    else if (b.status !== "aktif" || b.nama !== x.nama || n(b.nisn) !== n(x.nisn) || n(b.nis) !== n(x.nis) || n(b.jk) !== n(x.jk))
      out.push({ tabel: "murid", master_id: x.id, jenis: "berubah", nama: x.nama });
  }
  for (const b of bk.murid.filter((r) => r.status === "aktif")) {
    const x = mm.get(b.master_murid_id);
    if (!x || x.status !== "aktif")
      out.push({ tabel: "murid", master_id: b.master_murid_id, jenis: "hilang", nama: b.nama,
        detail: `Status di Data Induk: ${x?.status ?? "tidak ada"}`, status_master: x?.status });
  }

  const guruAktif = m.guru.filter((g) => g.status === "aktif");
  const gAktifId = new Set(guruAktif.map((g) => g.id));
  const bkGuru = new Map(bk.guru.map((g) => [g.master_guru_id, g]));
  for (const g of guruAktif) {
    const b = bkGuru.get(g.id);
    if (!b) out.push({ tabel: "guru", master_id: g.id, jenis: "baru", nama: g.nama });
    else if (!b.aktif || b.nama !== g.nama || n(b.nip) !== n(g.nip) || n(b.kode) !== n(g.kode) || n(b.jk) !== n(g.jk))
      out.push({ tabel: "guru", master_id: g.id, jenis: "berubah", nama: g.nama });
  }
  for (const b of bk.guru.filter((g) => g.aktif && !gAktifId.has(g.master_guru_id)))
    out.push({ tabel: "guru", master_id: b.master_guru_id, jenis: "hilang", nama: b.nama, detail: "Tidak aktif / tidak ada di Data Induk" });

  const mr = new Map(m.rombel.map((r) => [r.id, r]));
  const bkRombel = new Map(bk.rombel.map((r) => [r.master_rombel_id, r]));
  for (const r of m.rombel) {
    const b = bkRombel.get(r.id);
    if (!b) out.push({ tabel: "rombel", master_id: r.id, jenis: "baru", nama: r.nama });
    else if (!b.aktif || b.nama !== r.nama || n(b.tingkat) !== n(r.tingkat))
      out.push({ tabel: "rombel", master_id: r.id, jenis: "berubah", nama: r.nama });
  }
  for (const b of bk.rombel.filter((r) => r.aktif && !mr.has(r.master_rombel_id)))
    out.push({ tabel: "rombel", master_id: b.master_rombel_id, jenis: "hilang", nama: b.nama, detail: "Tidak ada di Data Induk" });

  const adaRombel = new Set(m.anggota.map((a) => a.murid_id));
  const adaWali = new Set(m.wali.map((w) => w.murid_id));
  const aktifId = new Set(muridAktif.map((x) => x.id));
  const peringatan = {
    siswaAktif: muridAktif.length,
    siswaTanpaNisn: muridAktif.filter((x) => !x.nisn).length,
    siswaTanpaTglLahir: muridAktif.filter((x) => !m.tglLahirAda.has(x.id)).length,
    siswaTanpaRombel: muridAktif.filter((x) => !adaRombel.has(x.id)).length,
    siswaTanpaGuruWali: muridAktif.filter((x) => !adaWali.has(x.id)).length,
    guruAktifTanpaNip: guruAktif.filter((g) => !g.nip).length,
    penugasanDiabaikan: m.wali.filter((w) => !aktifId.has(w.murid_id)).length,
    rombelTanpaWali: m.rombel.filter((r) => !r.wali_kelas_id).length,
  };
  return { selisih: out, peringatan };
}
