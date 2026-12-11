"use server";
import { bkAdmin } from "@/lib/supabase/admin";
import { wajibAdmin } from "@/lib/peran";
import { tglLahirMaster } from "@/lib/sync/master";

const S = Number(process.env.SCHOOL_ID ?? 1);
const DOMAIN = () => process.env.SISWA_EMAIL_DOMAIN ?? "siswa.bk.example";
const HURUF = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // tanpa karakter yang mudah tertukar

export type Acak = { nama: string; rombel: string; nisn: string; sandi: string };
export type HasilBatch = {
  dibuat: number; sudahAda: number; gagal: { nama: string; alasan: string }[]; sisa: number; acak: Acak[]; galat?: string;
};

function sandiAcak() {
  const b = new Uint32Array(10); crypto.getRandomValues(b);
  return Array.from(b, (x) => HURUF[x % HURUF.length]).join("");
}
// tanggal lahir ISO (yyyy-mm-dd) -> DDMMYYYY; bila tidak ada/rusak -> acak
function sandiAwal(tgl?: string): { sandi: string; acak: boolean } {
  const m = tgl?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? { sandi: `${m[3]}${m[2]}${m[1]}`, acak: false } : { sandi: sandiAcak(), acak: true };
}

export async function buatAkunSiswa(_prev: HasilBatch | null, _fd: FormData): Promise<HasilBatch> {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const hasil: HasilBatch = { dibuat: 0, sudahAda: 0, gagal: [], sisa: 0, acak: [] };
  try {
    const { data: rb } = await admin.from("rombel").select("id,nama").eq("school_id", S).limit(1000);
    const namaRombel = new Map((rb ?? []).map((r: any) => [r.id, r.nama]));
    const dilewati: number[] = [];
    const mulai = Date.now();

    while (Date.now() - mulai < 35000) {
      let q: any = admin.from("murid").select("id,master_murid_id,nisn,nama,rombel_id")
        .eq("school_id", S).eq("status", "aktif").is("user_id", null).not("nisn", "is", null).order("id").limit(20);
      if (dilewati.length) q = q.not("id", "in", `(${dilewati.join(",")})`);
      const { data: baris } = await q;
      if (!baris?.length) break;
      const tgl = await tglLahirMaster(baris.map((b: any) => b.master_murid_id));

      for (let i = 0; i < baris.length; i += 5) {
        await Promise.all(baris.slice(i, i + 5).map(async (b: any) => {
          const gagal = (alasan: string) => { dilewati.push(b.id); hasil.gagal.push({ nama: b.nama, alasan }); };
          const nisn = String(b.nisn).replace(/\D/g, "");
          if (!nisn) return gagal("NISN tidak valid");
          const { sandi, acak } = sandiAwal(tgl.get(b.master_murid_id));
          const email = `${nisn}@${DOMAIN()}`;

          let uid: string | undefined;
          const { data: cu, error } = await admin.auth.admin.createUser({
            email, password: sandi, email_confirm: true,
            app_metadata: { sumber: "siswa", wajib_ganti_password: true },
          });
          if (cu?.user) { uid = cu.user.id; hasil.dibuat++; }
          else if (/already|registered|exists/i.test(error?.message ?? "")) {
            const { data: ada } = await admin.rpc("id_user_by_email", { p_email: email });
            if (!ada) return gagal("Email sudah terdaftar tetapi akun tidak ditemukan");
            const { data: pakai } = await admin.from("murid").select("id").eq("user_id", ada).neq("id", b.id).limit(1);
            if (pakai?.length) return gagal("NISN ganda: akun dipakai siswa lain");
            uid = ada as string; hasil.sudahAda++;
          } else return gagal(error?.message ?? "Gagal membuat akun");

          const u1 = await admin.from("murid").update({ user_id: uid }).eq("id", b.id);
          const u2 = await admin.from("peran_pengguna").upsert(
            { user_id: uid, school_id: S, peran: "siswa", nama: b.nama, sumber: "sinkron", aktif: true },
            { onConflict: "user_id,school_id,peran" });
          if (u1.error || u2.error) return gagal((u1.error ?? u2.error)!.message);
          if (acak && cu?.user) hasil.acak.push({ nama: b.nama, rombel: namaRombel.get(b.rombel_id) ?? "-", nisn, sandi });
        }));
      }
    }
    const { count } = await admin.from("murid").select("id", { count: "exact", head: true })
      .eq("school_id", S).eq("status", "aktif").is("user_id", null).not("nisn", "is", null);
    hasil.sisa = count ?? 0;
    if (hasil.dibuat) await admin.from("audit_log").insert({ school_id: S, user_id: sesi.user.id, aksi: `buat ${hasil.dibuat} akun siswa`, tabel: "murid" });
  } catch (e: any) {
    hasil.galat = e?.message ?? "Terjadi kesalahan";
  }
  return hasil;
}

export type HasilReset = { pesan: string; nama?: string; sandi?: string; acak?: boolean };

// Lupa kata sandi: kembalikan ke kata sandi awal (wajib diganti lagi saat masuk)
export async function resetSandiSiswa(_prev: HasilReset | null, fd: FormData): Promise<HasilReset> {
  const sesi = await wajibAdmin();
  const admin = bkAdmin();
  const nisn = String(fd.get("nisn") ?? "").replace(/\D/g, "");
  if (!nisn) return { pesan: "Isi NISN." };
  const { data: m } = await admin.from("murid").select("id,nama,user_id,master_murid_id,status").eq("school_id", S).eq("nisn", nisn).maybeSingle();
  if (!m) return { pesan: "NISN tidak ditemukan." };
  if (!m.user_id) return { pesan: "Siswa ini belum punya akun. Buat akun dulu." };
  if (m.status !== "aktif") return { pesan: "Siswa ini tidak aktif." };
  const tgl = await tglLahirMaster([m.master_murid_id]);
  const { sandi, acak } = sandiAwal(tgl.get(m.master_murid_id));
  const { error } = await admin.auth.admin.updateUserById(m.user_id, { password: sandi, app_metadata: { wajib_ganti_password: true } });
  if (error) return { pesan: "Gagal: " + error.message };
  await admin.from("audit_log").insert({ school_id: S, user_id: sesi.user.id, aksi: "reset sandi siswa", tabel: "murid", rekaman_id: String(m.id) });
  return { pesan: "Kata sandi dikembalikan ke kata sandi awal.", nama: m.nama, sandi: acak ? sandi : undefined, acak };
}
