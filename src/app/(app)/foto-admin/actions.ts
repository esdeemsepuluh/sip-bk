"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { wajibAdmin } from "@/lib/peran";
import { bkAdmin, masterAuthAdmin } from "@/lib/supabase/admin";
import { simpanFotoInduk } from "@/lib/foto/induk";
import { bersihNisn } from "@/lib/akun-pusat";
import { semua } from "@/lib/sync/master";

const S = Number(process.env.SCHOOL_ID ?? 1);
const mdb = () => masterAuthAdmin().schema("master");
const APLIKASI = ["sipbk", "simguwa", "simeks"] as const;

export type HasilMassal = { status: "ok" | "tidak_cocok" | "dilewati" | "ganda" | "gagal"; pesan?: string };

// Satu foto per panggilan: nama berkas = NISN (murid) atau NIP/kode (guru). Foto sudah dikompres di browser admin.
export async function unggahMassal(fd: FormData): Promise<HasilMassal> {
  const sesi = await wajibAdmin();
  const jenis = fd.get("jenis") === "guru" ? "guru" : "murid";
  const timpa = fd.get("timpa") === "1";
  const kunci = String(fd.get("kunci") ?? "").trim();
  const f = fd.get("foto"), t = fd.get("thumb");
  if (!kunci) return { status: "tidak_cocok", pesan: "Nama berkas kosong" };
  if (!(f instanceof File) || !(t instanceof File) || !f.size || !t.size) return { status: "gagal", pesan: "Berkas foto tidak terbaca" };

  let baris: any[] = [];
  if (jenis === "murid") {
    const nisn = bersihNisn(kunci);
    if (!nisn) return { status: "tidak_cocok", pesan: "Nama berkas bukan NISN" };
    let r = await mdb().from("murid").select("id,nama,foto_versi,status").eq("nisn", nisn).limit(5);
    baris = r.data ?? [];
    if (baris.length === 0) { r = await mdb().from("murid").select("id,nama,foto_versi,status").eq("nis", nisn).limit(5); baris = r.data ?? []; }
  } else {
    let r = await mdb().from("guru").select("id,nama,foto_versi,status").eq("nip", kunci).limit(5);
    baris = r.data ?? [];
    if (baris.length === 0) { r = await mdb().from("guru").select("id,nama,foto_versi,status").eq("kode", kunci).limit(5); baris = r.data ?? []; }
  }
  if (baris.length > 1) { const aktif = baris.filter((b) => b.status === "aktif"); if (aktif.length) baris = aktif; }
  if (baris.length === 0) return { status: "tidak_cocok", pesan: "Tidak ada di Data Induk" };
  if (baris.length > 1) return { status: "ganda", pesan: "Lebih dari satu data cocok" };

  const m = baris[0];
  if ((m.foto_versi ?? 0) > 0 && !timpa) return { status: "dilewati", pesan: `${m.nama}: sudah punya foto` };

  const r = await simpanFotoInduk(jenis, m.id, Buffer.from(await f.arrayBuffer()), Buffer.from(await t.arrayBuffer()), "admin");
  if (!r.ok) return { status: "gagal", pesan: r.pesan };

  // Cerminkan versi ke SIP-BK agar foto langsung tampil (bila orangnya sudah ada di SIP-BK).
  await bkAdmin().from(jenis).update({ foto_versi: r.versi }).eq("school_id", S).eq(jenis === "murid" ? "master_murid_id" : "master_guru_id", m.id);
  void sesi;
  return { status: "ok", pesan: m.nama };
}

// Perbaiki cerminan foto_versi di SIP-BK dari Data Induk (mis. setelah admin mengunggah dari aplikasi lain).
export async function sinkronFotoVersi() {
  await wajibAdmin();
  const admin = bkAdmin();
  let diubah = 0;
  for (const [tabel, kolom] of [["murid", "master_murid_id"], ["guru", "master_guru_id"]] as const) {
    const master: any[] = [];
    for (let dari = 0; ; dari += 1000) {
      const { data, error } = await mdb().from(tabel).select("id,foto_versi").range(dari, dari + 999);
      if (error) throw new Error(error.message);
      master.push(...(data ?? []));
      if ((data ?? []).length < 1000) break;
    }
    const versi = new Map(master.map((x) => [x.id as string, (x.foto_versi as number) ?? 0]));
    const bk = await semua(admin, tabel, `id,${kolom},foto_versi`, (q) => q.eq("school_id", S));
    const beda = bk.filter((b: any) => b[kolom] && versi.has(b[kolom]) && versi.get(b[kolom]) !== (b.foto_versi ?? 0));
    for (let i = 0; i < beda.length; i += 20) {
      await Promise.all(beda.slice(i, i + 20).map((b: any) => admin.from(tabel).update({ foto_versi: versi.get(b[kolom]) }).eq("id", b.id)));
    }
    diubah += beda.length;
  }
  revalidatePath("/", "layout");
  redirect(`/foto-admin?ok=${encodeURIComponent(`Sinkron foto selesai: ${diubah} data diperbarui.`)}`);
}

export async function simpanPengaturan(fd: FormData) {
  const sesi = await wajibAdmin();
  const baris = APLIKASI.map((a) => ({
    aplikasi: a,
    mode: "induk",   // mode "lokal" belum tersedia di aplikasi; sengaja dikunci ke "induk"
    wajib_murid: fd.get(`wm_${a}`) === "on",
    wajib_guru: fd.get(`wg_${a}`) === "on",
    murid_boleh_ganti: fd.get(`bm_${a}`) === "on",
    guru_boleh_ganti: fd.get(`bg_${a}`) === "on",
    diubah_pada: new Date().toISOString(),
    diubah_oleh: sesi.user.email ?? sesi.user.id,
  }));
  const { error } = await mdb().from("pengaturan_foto").upsert(baris, { onConflict: "aplikasi" });
  if (error) redirect(`/foto-admin?e=${encodeURIComponent("Gagal menyimpan pengaturan: " + error.message)}`);
  redirect(`/foto-admin?ok=${encodeURIComponent("Pengaturan disimpan. Perubahan berlaku dalam sekitar 1 menit.")}`);
}
