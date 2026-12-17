"use server";
import { bkAdmin } from "@/lib/supabase/admin";
import { wajibAdmin } from "@/lib/peran";
import { bersihNisn, emailSiswa, sandiAcak, buatAkunPusat, setSandiPusat, idPusatDariEmail } from "@/lib/akun-pusat";
import { semuaAkunSiswaBK, kedaluwarsa } from "@/lib/akun-bk";

const S = Number(process.env.SCHOOL_ID ?? 1);

export type Acak = { nama: string; rombel: string; nisn: string; sandi: string };
export type HasilBatch = {
  dibuat: number; sudahAda: number; gagal: { nama: string; alasan: string }[]; sisa: number; acak: Acak[]; galat?: string;
};

const WAKTU_MAKS = 35000;
const SEKALIGUS = 6;

async function peta(admin: any) {
  const { data: rb } = await admin.from("rombel").select("id,nama").eq("school_id", S).limit(1000);
  return new Map<number, string>((rb ?? []).map((r: any) => [r.id, r.nama]));
}

// 1) Akun baru: murid aktif ber-NISN yang belum punya akun BK. Akun dibuat di Data Induk (sandi acak) + akun BK pendamping.
export async function buatAkunSiswa(_prev: HasilBatch | null, _fd: FormData): Promise<HasilBatch> {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const hasil: HasilBatch = { dibuat: 0, sudahAda: 0, gagal: [], sisa: 0, acak: [] };
  try {
    const namaRombel = await peta(admin);
    // Berhenti bila ada siswa aktif tanpa NISN
    const { count: tanpa } = await admin.from("murid").select("id", { count: "exact", head: true })
      .eq("school_id", S).eq("status", "aktif").or("nisn.is.null,nisn.eq.");
    if (tanpa) { hasil.galat = `Ada ${tanpa} siswa aktif tanpa NISN. Lengkapi di Data Induk, sinkron ulang, lalu coba lagi.`; return hasil; }

    const dilewati: number[] = [];
    const mulai = Date.now();
    while (Date.now() - mulai < WAKTU_MAKS) {
      let q: any = admin.from("murid").select("id,master_murid_id,nisn,nama,rombel_id")
        .eq("school_id", S).eq("status", "aktif").is("user_id", null).not("nisn", "is", null).order("rombel_id").order("id").limit(24);
      if (dilewati.length) q = q.not("id", "in", `(${dilewati.join(",")})`);
      const { data: baris } = await q;
      if (!baris?.length) break;

      for (let i = 0; i < baris.length; i += SEKALIGUS) {
        await Promise.all(baris.slice(i, i + SEKALIGUS).map(async (b: any) => {
          const gagal = (alasan: string) => { dilewati.push(b.id); hasil.gagal.push({ nama: b.nama, alasan }); };
          const nisn = bersihNisn(b.nisn);
          if (!nisn) return gagal("NISN tidak valid");
          const sandi = sandiAcak();
          const email = emailSiswa(nisn);
          try {
            const pusat = await buatAkunPusat({ nisn, masterMuridId: b.master_murid_id ?? null, sandi });

            let uid: string | undefined;
            const meta = { sumber: "siswa", wajib_ganti_password: pusat.sandiDipakai, master_user_id: pusat.id, sandi_awal_pada: new Date().toISOString() };
            const { data: cu, error } = await admin.auth.admin.createUser({
              email, password: crypto.randomUUID() + crypto.randomUUID(), email_confirm: true, app_metadata: meta,
            });
            if (cu?.user) uid = cu.user.id;
            else if (/already|registered|exists/i.test(error?.message ?? "")) {
              const { data: ada } = await admin.rpc("id_user_by_email", { p_email: email });
              if (!ada) return gagal("Email sudah terdaftar di BK tetapi akun tidak ditemukan");
              const { data: pakai } = await admin.from("murid").select("id").eq("user_id", ada).neq("id", b.id).limit(1);
              if (pakai?.length) return gagal("NISN ganda: akun dipakai siswa lain");
              uid = ada as string;
              await admin.auth.admin.updateUserById(uid, { app_metadata: meta });
            } else return gagal(error?.message ?? "Gagal membuat akun BK");

            const u1 = await admin.from("murid").update({ user_id: uid }).eq("id", b.id);
            const u2 = await admin.from("peran_pengguna").upsert(
              { user_id: uid, school_id: S, peran: "siswa", nama: b.nama, sumber: "sinkron", aktif: true },
              { onConflict: "user_id,school_id,peran" });
            if (u1.error || u2.error) return gagal((u1.error ?? u2.error)!.message);
            pusat.baru ? hasil.dibuat++ : hasil.sudahAda++;
            if (pusat.sandiDipakai) hasil.acak.push({ nama: b.nama, rombel: namaRombel.get(b.rombel_id) ?? "-", nisn, sandi });
          } catch (e: any) { gagal(e?.message ?? "Gagal membuat akun"); }
        }));
      }
    }
    const { count } = await admin.from("murid").select("id", { count: "exact", head: true })
      .eq("school_id", S).eq("status", "aktif").is("user_id", null).not("nisn", "is", null);
    hasil.sisa = count ?? 0;
    if (hasil.dibuat + hasil.sudahAda) await admin.from("audit_log").insert({ school_id: S, user_id: sesi.user.id, aksi: `buat ${hasil.dibuat + hasil.sudahAda} akun siswa`, tabel: "murid" });
  } catch (e: any) {
    hasil.galat = e?.message ?? "Terjadi kesalahan";
  }
  return hasil;
}

// 2) Keluarkan ulang sandi acak: (a) akun lama (sandi tanggal lahir) yang belum pernah dipakai masuk, (b) akun yang belum ganti sandi lewat batas hari.
async function keluarkanUlang(pilih: "lama" | "kedaluwarsa"): Promise<HasilBatch> {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const hasil: HasilBatch = { dibuat: 0, sudahAda: 0, gagal: [], sisa: 0, acak: [] };
  try {
    const namaRombel = await peta(admin);
    const semua = await semuaAkunSiswaBK();
    const calon = semua.filter((u) => pilih === "lama"
      ? !u.app_metadata?.master_user_id && !u.last_sign_in_at
      : !!u.app_metadata?.master_user_id && u.app_metadata?.wajib_ganti_password === true && kedaluwarsa(u));
    const mulai = Date.now();
    let i = 0;
    for (; i < calon.length && Date.now() - mulai < WAKTU_MAKS; i += SEKALIGUS) {
      await Promise.all(calon.slice(i, i + SEKALIGUS).map(async (u) => {
        const { data: m } = await admin.from("murid").select("id,nama,nisn,master_murid_id,rombel_id,status").eq("school_id", S).eq("user_id", u.id).maybeSingle();
        const nama = m?.nama ?? u.email ?? u.id;
        const gagal = (alasan: string) => hasil.gagal.push({ nama, alasan });
        if (!m || m.status !== "aktif") return;          // tidak aktif: dilewati
        const nisn = bersihNisn(m.nisn);
        if (!nisn) return gagal("NISN kosong");
        const sandi = sandiAcak();
        try {
          let idP = u.app_metadata?.master_user_id as string | undefined;
          if (!idP) {
            const p = await buatAkunPusat({ nisn, masterMuridId: m.master_murid_id ?? null, sandi });
            idP = p.id;
            if (!p.sandiDipakai) await setSandiPusat(idP, sandi, true);
          } else await setSandiPusat(idP, sandi, true);
          const { error } = await admin.auth.admin.updateUserById(u.id, {
            password: crypto.randomUUID() + crypto.randomUUID(),
            app_metadata: { master_user_id: idP, wajib_ganti_password: true, sandi_awal_pada: new Date().toISOString() },
          });
          if (error) return gagal(error.message);
          hasil.dibuat++;
          hasil.acak.push({ nama, rombel: namaRombel.get(m.rombel_id) ?? "-", nisn, sandi });
        } catch (e: any) { gagal(e?.message ?? "Gagal"); }
      }));
    }
    hasil.sisa = Math.max(0, calon.length - i);
    if (hasil.dibuat) await admin.from("audit_log").insert({ school_id: S, user_id: sesi.user.id, aksi: `keluarkan ulang sandi ${hasil.dibuat} siswa (${pilih})`, tabel: "murid" });
  } catch (e: any) {
    hasil.galat = e?.message ?? "Terjadi kesalahan";
  }
  return hasil;
}
export async function pindahkanAkunLama(_p: HasilBatch | null, _fd: FormData) { return keluarkanUlang("lama"); }
export async function resetKedaluwarsa(_p: HasilBatch | null, _fd: FormData) { return keluarkanUlang("kedaluwarsa"); }

export type HasilReset = { pesan: string; nama?: string; sandi?: string; acak?: boolean };

// Lupa kata sandi: sandi acak baru di Data Induk (berlaku untuk SIP-BK, SIMGUWA, SIMEKS), wajib diganti lagi saat masuk
export async function resetSandiSiswa(_prev: HasilReset | null, fd: FormData): Promise<HasilReset> {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const nisn = bersihNisn(fd.get("nisn"));
  if (!nisn) return { pesan: "Isi NISN." };
  const { data: m } = await admin.from("murid").select("id,nama,user_id,master_murid_id,status").eq("school_id", S).eq("nisn", nisn).maybeSingle();
  if (!m) return { pesan: "NISN tidak ditemukan." };
  if (!m.user_id) return { pesan: "Siswa ini belum punya akun. Buat akun dulu." };
  if (m.status !== "aktif") return { pesan: "Siswa ini tidak aktif." };
  const sandi = sandiAcak();
  try {
    const { data: u } = await admin.auth.admin.getUserById(m.user_id);
    let idP = u?.user?.app_metadata?.master_user_id as string | undefined;
    if (!idP) idP = await idPusatDariEmail(emailSiswa(nisn));
    if (!idP) { const p = await buatAkunPusat({ nisn, masterMuridId: m.master_murid_id ?? null, sandi }); idP = p.id; }
    await setSandiPusat(idP, sandi, true);
    const { error } = await admin.auth.admin.updateUserById(m.user_id, {
      app_metadata: { master_user_id: idP, wajib_ganti_password: true, sandi_awal_pada: new Date().toISOString() },
    });
    if (error) return { pesan: "Gagal: " + error.message };
  } catch (e: any) { return { pesan: "Gagal: " + (e?.message ?? "tidak diketahui") }; }
  await admin.from("audit_log").insert({ school_id: S, user_id: sesi.user.id, aksi: "reset sandi siswa", tabel: "murid", rekaman_id: String(m.id) });
  return { pesan: "Kata sandi diganti dengan sandi acak baru. Berlaku di SIP-BK, SIMGUWA, dan SIMEKS.", nama: m.nama, sandi, acak: true };
}
