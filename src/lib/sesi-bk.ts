import { bkAdmin } from "@/lib/supabase/admin";
import { bkServer } from "@/lib/supabase/server";

// Membuka sesi BK untuk akun BK yang sudah ada (kata sandi sudah diperiksa ke Data Induk).
export async function bukaSesiBK(email: string): Promise<boolean> {
  const { data: link } = await bkAdmin().auth.admin.generateLink({ type: "magiclink", email });
  const token = link?.properties?.hashed_token;
  if (!token) return false;
  const sb = await bkServer();
  const { error } = await sb.auth.verifyOtp({ type: "magiclink", token_hash: token });
  return !error;
}
