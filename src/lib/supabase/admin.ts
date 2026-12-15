import { createClient } from "@supabase/supabase-js";

// Service role: HANYA dipakai di server action/route. Melewati RLS.
export function bkAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { db: { schema: "bk" }, auth: { persistSession: false, autoRefreshToken: false } }
  );
}

// Klien project Master Data: hanya untuk memeriksa email + kata sandi guru.
export function masterClient() {
  return createClient(
    process.env.MASTER_SUPABASE_URL!,
    process.env.MASTER_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

// Klien admin Data Induk untuk akun login siswa (Auth). Kunci service: hanya di server.
export function masterAuthAdmin() {
  return createClient(
    process.env.MASTER_SUPABASE_URL!,
    process.env.MASTER_SUPABASE_SERVICE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
