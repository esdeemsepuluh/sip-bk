import { bkServer } from "@/lib/supabase/server";

const S = Number(process.env.SCHOOL_ID ?? 1);

// Daftar bantuan diambil dari pengaturan agar nomor dapat diperbarui tanpa mengubah kode.
export async function PanelBantuan({ tegas = false }: { tegas?: boolean }) {
  const { data: pl } = await (await bkServer()).from("pengaturan_layanan").select("jam_layanan,target_respons,kontak_sekolah,bantuan").eq("school_id", S).maybeSingle();
  const bantuan: { nama: string; kontak: string; ket?: string }[] = (pl?.bantuan as any) ?? [];
  const isi = (
    <>
      {tegas && (
        <>
          <p><strong>Terima kasih sudah bercerita. Kamu tidak harus menghadapi ini sendirian.</strong></p>
          <p>Pesanmu sudah masuk ke guru BK dengan prioritas. Namun guru BK tidak selalu bisa membacanya saat itu juga, jadi bila kamu merasa tidak aman atau ingin menyakiti dirimu sekarang, jangan menunggu balasan:</p>
          <ul>
            <li>Segera temui guru, guru BK, atau orang dewasa yang kamu percaya, dan jangan sendirian.</li>
            {pl?.kontak_sekolah && <li>Hubungi guru BK sekolah: <strong>{pl.kontak_sekolah}</strong></li>}
          </ul>
        </>
      )}
      <p style={{ margin: ".4rem 0" }}><strong>Bantuan yang bisa dihubungi:</strong></p>
      <ul>
        {bantuan.map((b, i) => <li key={i}><strong>{b.nama}</strong>: {b.kontak}{b.ket ? <small> ({b.ket})</small> : null}</li>)}
      </ul>
      <p><small>Jam layanan guru BK: {pl?.jam_layanan}. Balasan {pl?.target_respons}. Pesan di SIP-BK tidak dipantau setiap saat.</small></p>
    </>
  );
  return tegas ? <section className="krisis" role="region" aria-label="Bantuan darurat">{isi}</section>
    : <details className="bantuan"><summary>Butuh bantuan sekarang?</summary>{isi}</details>;
}
