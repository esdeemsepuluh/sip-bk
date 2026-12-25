import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { COOKIE_INGAT, opsiSesi } from "@/lib/ingat";

// Klien BK berbasis sesi pengguna (RLS berlaku). Schema: bk
export async function bkServer() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: "bk" },
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
          try { list.forEach(({ name, value, options }) => jar.set(name, value, opsiSesi(jar.get(COOKIE_INGAT)?.value, value, options))); } catch {}
        },
      },
    }
  );
}
