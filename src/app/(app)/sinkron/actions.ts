"use server";
import { redirect } from "next/navigation";
import { bkAdmin } from "@/lib/supabase/admin";
import { bkServer } from "@/lib/supabase/server";
import { wajibAdmin } from "@/lib/peran";
import { ambilMaster, semua } from "@/lib/sync/master";
import { susunRencana } from "@/lib/sync/rencana";
import { sinkronKop } from "@/lib/sync/kop";

const S = Number(process.env.SCHOOL_ID ?? 1);
const potong = <T,>(a: T[], n = 500) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

async function keadaanBk(admin: any) {
  const [murid, guru, rombel] = await Promise.all([
    semua(admin, "murid", "id,master_murid_id,nis,nisn,nama,jk,status,user_id", (q) => q.eq("school_id", S)),
    semua(admin, "guru", "id,master_guru_id,nama,nip,kode,jk,aktif", (q) => q.eq("school_id", S)),
    semua(admin, "rombel", "id,master_rombel_id,nama,tingkat,aktif", (q) => q.eq("school_id", S)),
  ]);
  return { murid, guru, rombel };
}

// LANGKAH 1: bandingkan Data Induk dengan BK, simpan sebagai pratinjau (belum mengubah apa pun)
export async function buatPratinjau() {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const master = await ambilMaster();
  const { selisih, peringatan } = susunRencana(master, await keadaanBk(admin));

  await admin.from("sync_log").update({ status: "dibatalkan" }).eq("school_id", S).eq("status", "pratinjau");
  const { data: log, error } = await admin.from("sync_log").insert({
    school_id: S, jenis: "semua", status: "pratinjau", dijalankan_oleh: sesi.user.id,
    ringkasan: { peringatan, jumlah: selisih.length },
  }).select("id").single();
  if (error || !log) throw new Error("Gagal membuat pratinjau");

  const baris = selisih.map((x) => ({
    sync_id: log.id, tabel: x.tabel, master_id: x.master_id, jenis: x.jenis,
    data: { nama: x.nama, detail: x.detail ?? null, status_master: x.status_master ?? null },
    keputusan: x.jenis === "hilang" ? "nonaktifkan" : "terapkan",
  }));
  for (const c of potong(baris)) await admin.from("sync_selisih").insert(c);
  redirect("/sinkron");
}

// LANGKAH 2: terapkan sesuai keputusan admin
export async function terapkan(fd: FormData) {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const logId = Number(fd.get("log_id"));
  const { data: log } = await admin.from("sync_log").select("id,status").eq("id", logId).eq("school_id", S).single();
  if (!log || log.status !== "pratinjau") redirect("/sinkron");

  // 1. keputusan untuk data yang hilang
  const hilang = await semua(admin, "sync_selisih", "id,tabel,master_id,data", (q) => q.eq("sync_id", logId).eq("jenis", "hilang"));
  const pilihan = (id: number) => { const v = String(fd.get(`k_${id}`) ?? ""); return ["nonaktifkan", "hapus", "abaikan"].includes(v) ? v : "nonaktifkan"; };
  const hasil = { hapusGagal: 0, nonaktif: 0, dihapus: 0, diabaikan: 0 };
  for (const h of hilang ?? []) await admin.from("sync_selisih").update({ keputusan: pilihan(h.id), diputuskan_oleh: sesi.user.id }).eq("id", h.id);

  const master = await ambilMaster();   // ambil ulang agar datanya paling baru

  // 2. guru
  const guruAktif = master.guru.filter((g) => g.status === "aktif");
  for (const c of potong(guruAktif.map((g) => ({
    school_id: S, master_guru_id: g.id, kode: g.kode, nama: g.nama, jk: g.jk, nip: g.nip, aktif: true,
  })))) { const { error } = await admin.from("guru").upsert(c, { onConflict: "school_id,master_guru_id" }); if (error) throw new Error("guru: " + error.message); }

  // 3. rombel (wali kelas ditautkan setelah peta guru ada)
  const peta = async (tabel: string, kolom: string) =>
    new Map((await semua(admin, tabel, `id,${kolom}`, (q) => q.eq("school_id", S))).map((r: any) => [r[kolom] as string, r.id as number]));
  const guruMap = await peta("guru", "master_guru_id");
  for (const c of potong(master.rombel.map((r) => ({
    school_id: S, master_rombel_id: r.id, nama: r.nama, tingkat: r.tingkat, aktif: true,
    wali_kelas_guru_id: r.wali_kelas_id ? guruMap.get(r.wali_kelas_id) ?? null : null,
  })))) { const { error } = await admin.from("rombel").upsert(c, { onConflict: "school_id,master_rombel_id" }); if (error) throw new Error("rombel: " + error.message); }
  const rombelMap = await peta("rombel", "master_rombel_id");

  // siswa yang sebelumnya non-aktif tetapi kini aktif lagi di Data Induk (akunnya perlu dibuka kembali)
  const lama = await semua(admin, "murid", "master_murid_id,user_id,status", (q) => q.eq("school_id", S).neq("status", "aktif").not("user_id", "is", null));
  const aktifLagi = lama.filter((l: any) => master.murid.some((x) => x.id === l.master_murid_id && x.status === "aktif"));

  // 4. siswa aktif (+ rombel aktif). user_id tidak disentuh.
  const rombelDari = new Map(master.anggota.map((a) => [a.murid_id, a.rombel_id]));
  const muridAktif = master.murid.filter((x) => x.status === "aktif");
  const sekarang = new Date().toISOString();
  for (const c of potong(muridAktif.map((x) => ({
    school_id: S, master_murid_id: x.id, nis: x.nis, nisn: x.nisn, nama: x.nama, jk: x.jk,
    status: "aktif", aktif: true, disinkron_pada: sekarang,
    rombel_id: rombelDari.has(x.id) ? rombelMap.get(rombelDari.get(x.id)!) ?? null : null,
  })))) { const { error } = await admin.from("murid").upsert(c, { onConflict: "school_id,master_murid_id" }); if (error) throw new Error("murid: " + error.message); }
  const muridMap = await peta("murid", "master_murid_id");
  for (const l of aktifLagi) {
    await admin.auth.admin.updateUserById(l.user_id, { ban_duration: "none" });
    await admin.from("peran_pengguna").update({ aktif: true }).eq("user_id", l.user_id).eq("school_id", S).eq("peran", "siswa");
  }

  // 5. guru wali: relasi turunan, dibangun ulang dari penugasan aktif (siswa non-aktif diabaikan)
  const aktifId = new Set(muridAktif.map((x) => x.id));
  const gAktif = new Set(guruAktif.map((g) => g.id));
  await admin.from("guru_wali_murid").delete().eq("school_id", S);
  const wali = master.wali.filter((w) => aktifId.has(w.murid_id) && gAktif.has(w.guru_id))
    .map((w) => ({ school_id: S, guru_id: guruMap.get(w.guru_id), murid_id: muridMap.get(w.murid_id), tahun_ajaran: w.tahun_ajaran }))
    .filter((w) => w.guru_id && w.murid_id);
  for (const c of potong(wali)) await admin.from("guru_wali_murid").upsert(c, { onConflict: "murid_id,tahun_ajaran", ignoreDuplicates: true });

  // 6. data yang hilang sesuai keputusan
  for (const h of hilang ?? []) {
    const k = pilihan(h.id);
    if (k === "abaikan") { hasil.diabaikan++; continue; }
    const tabel = h.tabel as "murid" | "guru" | "rombel";
    const kolom = tabel === "murid" ? "master_murid_id" : tabel === "guru" ? "master_guru_id" : "master_rombel_id";
    const nonaktifkan = async () => {
      if (tabel === "murid") {
        const st = ["keluar", "pindah", "lulus"].includes(h.data?.status_master) ? h.data.status_master : "nonaktif";
        const { data: b } = await admin.from("murid").update({ status: st, aktif: false, rombel_id: null }).eq("school_id", S).eq(kolom, h.master_id).select("user_id");
        const uid = b?.[0]?.user_id;
        if (uid) {
          await admin.from("peran_pengguna").update({ aktif: false }).eq("user_id", uid).eq("school_id", S);
          await admin.auth.admin.updateUserById(uid, { ban_duration: "876000h" });   // blokir login siswa non-aktif
        }
      } else await admin.from(tabel).update({ aktif: false }).eq("school_id", S).eq(kolom, h.master_id);
      hasil.nonaktif++;
    };
    if (k === "hapus") {
      const { error } = await admin.from(tabel).delete().eq("school_id", S).eq(kolom, h.master_id);
      if (error) { hasil.hapusGagal++; await nonaktifkan(); } else hasil.dihapus++;
    } else await nonaktifkan();
  }

  // 7. peran guru wali / wali kelas otomatis (memakai sesi admin yang sedang login)
  const sb = await bkServer();
  await sb.rpc("terapkan_peran_otomatis");

  // 8. kop sekolah
  const kop = await sinkronKop(sb, S);

  await admin.from("sync_log").update({ status: "diterapkan", ringkasan: { ...hasil, kop: kop.pesan, siswa: muridAktif.length, guru: guruAktif.length } }).eq("id", logId);
  redirect("/sinkron?ok=1");
}
