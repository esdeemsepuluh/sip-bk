import { bkAdmin } from "@/lib/supabase/admin";
import { bkServer } from "@/lib/supabase/server";

// Membuka sesi BK untuk akun BK yang sudah ada (kata sandi sudah diperiksa ke Data Induk).
// userIdDiharapkan (bila diberikan): sesi hanya sah bila akun yang terbuka persis akun itu. Ini mencegah
// generateLink membuat akun BK baru tanpa peran saat email yang dipakai berbeda dari email akun tertaut.
export async function bukaSesiBK(email: string, userIdDiharapkan?: string): Promise<boolean> {
  const { data: link } = await bkAdmin().auth.admin.generateLink({ type: "magiclink", email });
  const token = link?.properties?.hashed_token;
  if (!token) return false;
  const sb = await bkServer();
  const { data, error } = await sb.auth.verifyOtp({ type: "magiclink", token_hash: token });
  if (error) return false;
  if (userIdDiharapkan && data?.user?.id !== userIdDiharapkan) { await sb.auth.signOut(); return false; }
  return true;
}
