"use server";
import { bkAdmin } from "@/lib/supabase/admin";
import { wajibAdmin } from "@/lib/peran";
import { bersihNisn, emailSiswa, sandiAcak, buatAkunPusat, setSandiPusat, idPusatDariEmail } from "@/lib/akun-pusat";
import { semuaAkunSiswaBK, kedaluwarsa, domainBeda } from "@/lib/akun-bk";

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
type OpsiKurang = { pegang: Set<string>; mulai: string };

async function muridBerAkun(admin: any) {
  const peta = new Map<string, { nisn: string; rombel_id: number }>();
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await admin.from("murid").select("user_id,nisn,rombel_id").eq("school_id", S).eq("status", "aktif").not("user_id", "is", null).order("id").range(dari, dari + 999);
    if (error) throw new Error(error.message);
    (data ?? []).forEach((m: any) => peta.set(m.user_id, { nisn: bersihNisn(m.nisn), rombel_id: m.rombel_id }));
    if (!data || data.length < 1000) break;
  }
  return peta;
}

/** Akun yang belum pernah diganti sandinya oleh siswa dan NISN-nya tidak ada di daftar yang sudah dipegang admin. */
async function calonKurang(admin: any, o: OpsiKurang) {
  const [semua, mm] = await Promise.all([semuaAkunSiswaBK(), muridBerAkun(admin)]);
  return semua.filter((u) => {
    const m = mm.get(u.id);
    if (!m || !m.nisn || o.pegang.has(m.nisn)) return false;
    if (!u.app_metadata?.master_user_id || u.app_metadata?.wajib_ganti_password !== true) return false;
    const pada = u.app_metadata?.sandi_awal_pada as string | undefined;
    return !(pada && pada >= o.mulai);        // yang sudah diberi sandi baru pada proses ini dilewati
  }).map((u) => ({ u, m: mm.get(u.id)! }));
}

const ambilNisn = (teks: string) => new Set((teks.match(/\d{10}/g) ?? []).map(bersihNisn).filter(Boolean));

export type PratinjauKurang = { dikenali: number; tidakAda: number; belumGanti: number; perRombel: { rombel: string; jumlah: number }[]; galat?: string };
export async function pratinjauKurang(teks: string): Promise<PratinjauKurang> {
  await wajibAdmin();
  try {
    const admin = bkAdmin();
    const pegang = ambilNisn(teks);
    const [calon, nama] = await Promise.all([calonKurang(admin, { pegang, mulai: "9" }), peta(admin)]);
    const hitung = new Map<string, number>();
    calon.forEach(({ m }) => { const r = nama.get(m.rombel_id) ?? "-"; hitung.set(r, (hitung.get(r) ?? 0) + 1); });
    const semua = await semuaAkunSiswaBK();
    const belumGanti = semua.filter((u) => u.app_metadata?.master_user_id && u.app_metadata?.wajib_ganti_password === true).length;
    return { dikenali: pegang.size, tidakAda: calon.length, belumGanti, perRombel: [...hitung.entries()].map(([rombel, jumlah]) => ({ rombel, jumlah })).sort((a, b) => a.rombel.localeCompare(b.rombel, "id", { numeric: true })) };
  } catch (e: any) { return { dikenali: 0, tidakAda: 0, belumGanti: 0, perRombel: [], galat: e?.message ?? "Gagal" }; }
}

type OpsiRombel = { rombelId: number | null; termasukGanti: boolean; mulai: string };

async function calonRombel(admin: any, o: OpsiRombel) {
  const [semua, mm] = await Promise.all([semuaAkunSiswaBK(), muridBerAkun(admin)]);
  return semua.filter((u) => {
    const m = mm.get(u.id);
    if (!m || !m.nisn) return false;
    if (o.rombelId != null && m.rombel_id !== o.rombelId) return false;
    const pada = u.app_metadata?.sandi_awal_pada as string | undefined;
    if (pada && pada >= o.mulai) return false;                 // sudah diterbitkan pada proses ini
    if (o.termasukGanti) return true;
    const belumGanti = u.app_metadata?.master_user_id && u.app_metadata?.wajib_ganti_password === true;
    const lamaBelumPakai = !u.app_metadata?.master_user_id && !u.last_sign_in_at;
    return !!(belumGanti || lamaBelumPakai);
  }).map((u) => ({ u, m: mm.get(u.id)! }));
}

export type RingkasRombel = { id: number; nama: string; siswa: number; akun: number; belumGanti: number };
export async function ringkasRombel(): Promise<RingkasRombel[]> {
  await wajibAdmin();
  const admin = bkAdmin();
  const nama = await peta(admin);
  const semua = await semuaAkunSiswaBK();
  const flag = new Map(semua.map((u) => [u.id, u]));
  const hit = new Map<number, RingkasRombel>();
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await admin.from("murid").select("user_id,rombel_id").eq("school_id", S).eq("status", "aktif").order("id").range(dari, dari + 999);
    if (error) throw new Error(error.message);
    (data ?? []).forEach((m: any) => {
      const r = hit.get(m.rombel_id) ?? { id: m.rombel_id, nama: nama.get(m.rombel_id) ?? "-", siswa: 0, akun: 0, belumGanti: 0 };
      r.siswa++;
      const u = m.user_id ? flag.get(m.user_id) : undefined;
      if (u) { r.akun++; if (u.app_metadata?.wajib_ganti_password === true || (!u.app_metadata?.master_user_id && !u.last_sign_in_at)) r.belumGanti++; }
      hit.set(m.rombel_id, r);
    });
    if (!data || data.length < 1000) break;
  }
  return [...hit.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id", { numeric: true }));
}

async function keluarkanUlang(pilih: "lama" | "kedaluwarsa" | "kurang" | "rombel", opsi?: OpsiKurang | OpsiRombel): Promise<HasilBatch> {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const hasil: HasilBatch = { dibuat: 0, sudahAda: 0, gagal: [], sisa: 0, acak: [] };
  try {
    const namaRombel = await peta(admin);
    const semua = pilih === "kurang" ? (await calonKurang(admin, opsi as OpsiKurang)).map((x) => x.u) : pilih === "rombel" ? (await calonRombel(admin, opsi as OpsiRombel)).map((x) => x.u) : await semuaAkunSiswaBK();
    const calon = pilih === "kurang" || pilih === "rombel" ? semua : semua.filter((u) => pilih === "lama"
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
export async function terbitkanPerRombel(_p: HasilBatch | null, fd: FormData) {
  const r = String(fd.get("rombel") ?? "");
  const mulai = String(fd.get("mulai") ?? "");
  if (!mulai) return { dibuat: 0, sudahAda: 0, gagal: [], sisa: 0, acak: [], galat: "Permintaan tidak lengkap." } as HasilBatch;
  return keluarkanUlang("rombel", { rombelId: r ? Number(r) : null, termasukGanti: fd.get("ganti") === "1", mulai });
}
export async function resetYangKurang(_p: HasilBatch | null, fd: FormData) {
  const pegang = ambilNisn(String(fd.get("pegang") ?? ""));
  const mulai = String(fd.get("mulai") ?? "");
  if (pegang.size < 10 || !mulai) return { dibuat: 0, sudahAda: 0, gagal: [], sisa: 0, acak: [], galat: "Daftar NISN yang dipegang terlalu sedikit atau kosong. Proses dibatalkan." } as HasilBatch;
  return keluarkanUlang("kurang", { pegang, mulai });
}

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

// 3) Seragamkan email akun BK siswa ke domain SISWA_EMAIL_DOMAIN (akun lama memakai domain bawaan lain).
// Bila email tujuan sudah dipakai akun "nyasar" (tanpa murid dan tanpa peran), akun nyasar itu dihapus lebih dulu.
export async function rapikanEmailSiswa(_prev: HasilBatch | null, _fd: FormData): Promise<HasilBatch> {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const hasil: HasilBatch = { dibuat: 0, sudahAda: 0, gagal: [], sisa: 0, acak: [] };
  try {
    const calon = (await semuaAkunSiswaBK()).filter(domainBeda);
    const mulai = Date.now();
    let i = 0;
    for (; i < calon.length && Date.now() - mulai < WAKTU_MAKS; i += SEKALIGUS) {
      await Promise.all(calon.slice(i, i + SEKALIGUS).map(async (u) => {
        const { data: m } = await admin.from("murid").select("nama,nisn").eq("school_id", S).eq("user_id", u.id).maybeSingle();
        const nama = m?.nama ?? u.email ?? u.id;
        const gagal = (alasan: string) => hasil.gagal.push({ nama, alasan });
        const nisn = bersihNisn(m?.nisn);
        if (!m || !nisn) return gagal("Tidak tertaut ke murid ber-NISN, dilewati");
        const baru = emailSiswa(nisn).toLowerCase();
        let { error } = await admin.auth.admin.updateUserById(u.id, { email: baru, email_confirm: true });
        if (error && /already|registered|exists/i.test(error.message)) {
          const { data: id } = await admin.rpc("id_user_by_email", { p_email: baru });
          const nyasar = id as string | null;
          if (!nyasar || nyasar === u.id) return gagal("Email tujuan dipakai akun lain yang tak ditemukan");
          const [{ count: cm }, { count: cp }] = await Promise.all([
            admin.from("murid").select("id", { count: "exact", head: true }).eq("user_id", nyasar),
            admin.from("peran_pengguna").select("id", { count: "exact", head: true }).eq("user_id", nyasar),
          ]);
          if (cm || cp) return gagal("Email tujuan dipakai akun lain yang punya data/peran: cek manual");
          const del = await admin.auth.admin.deleteUser(nyasar);
          if (del.error) return gagal("Gagal menghapus akun nyasar: " + del.error.message);
          ({ error } = await admin.auth.admin.updateUserById(u.id, { email: baru, email_confirm: true }));
        }
        if (error) return gagal(error.message);
        hasil.dibuat++;
      }));
    }
    hasil.sisa = Math.max(0, calon.length - i);
    if (hasil.dibuat) await admin.from("audit_log").insert({ school_id: S, user_id: sesi.user.id, aksi: `seragamkan email ${hasil.dibuat} akun siswa BK`, tabel: "murid" });
  } catch (e: any) {
    hasil.galat = e?.message ?? "Terjadi kesalahan";
  }
  return hasil;
}
