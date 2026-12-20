import { NextResponse, type NextRequest } from "next/server";
import { ambilSesi } from "@/lib/peran";
import { bacaRefFoto, unduhFotoInduk } from "@/lib/foto/induk";
import { JENIS_VALID, type JenisFoto } from "@/lib/foto/url";

// Menyajikan foto dari Data Induk lewat URL stabil. Wajib login (middleware + pemeriksaan sesi di sini).
// Cache browser 1 tahun: aman karena URL memuat ?v=<foto_versi>, jadi foto baru = URL baru.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ jenis: string; id: string }> }) {
  const { jenis, id } = await params;
  if (!JENIS_VALID.includes(jenis as JenisFoto) || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return new NextResponse(null, { status: 404 });

  const sesi = await ambilSesi();
  if (!sesi) return new NextResponse(null, { status: 401 });

  // Murid hanya boleh melihat fotonya sendiri; foto guru dan instruktur boleh dilihat semua pengguna yang login.
  const hanyaSiswa = sesi.peran.length > 0 && sesi.peran.every((p) => p === "siswa");
  if (hanyaSiswa && jenis === "murid") {
    const milikku = (sesi.user.user_metadata?.master_murid_id ?? sesi.user.app_metadata?.master_murid_id) as string | undefined;
    if (milikku !== id) return new NextResponse(null, { status: 403 });
  }

  const ref = await bacaRefFoto(jenis as JenisFoto, id);
  const ukuran = req.nextUrl.searchParams.get("u") === "foto" ? "foto" : "thumb";
  const path = ref ? (ukuran === "foto" ? ref.foto_path : ref.thumb_path) : null;
  if (!path) return new NextResponse(null, { status: 404 });

  const etag = `"${id}-${ref!.foto_versi}-${ukuran}"`;
  if (req.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers: { ETag: etag } });

  const f = await unduhFotoInduk(path);
  if (!f) return new NextResponse(null, { status: 404 });
  return new NextResponse(f.data, {
    headers: { "Content-Type": f.mime, ETag: etag, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
