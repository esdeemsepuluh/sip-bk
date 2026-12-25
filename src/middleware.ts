import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { aturUmur, NAMA_INGAT } from "@/lib/ingat";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, aturUmur(req.cookies.get(NAMA_INGAT)?.value, options)));
        },
      },
    }
  );
  const { data: { user } } = await sb.auth.getUser();
  if (!user && !req.nextUrl.pathname.startsWith("/login") && !req.nextUrl.pathname.startsWith("/masuk-siswa") && !req.nextUrl.pathname.startsWith("/verifikasi") && !req.nextUrl.pathname.startsWith("/api/sinkron-kehadiran") && !req.nextUrl.pathname.startsWith("/api/sinkron-foto")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  // Sudah masuk: jangan tampilkan formulir masuk lagi (misalnya dari bookmark).
  const q = req.nextUrl;
  if (user && req.method === "GET" && (q.pathname === "/login" || q.pathname === "/masuk-siswa") && !q.searchParams.has("e")) {
    const alih = NextResponse.redirect(new URL("/", req.url));
    res.cookies.getAll().forEach((c) => alih.cookies.set(c));
    return alih;
  }
  return res;
}

// Logo, ikon, dan manifest harus bisa dimuat tanpa login (halaman masuk memakainya).
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|manifest.webmanifest).*)"] };
