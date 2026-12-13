import { notFound, redirect } from "next/navigation";
import { ambilSesi } from "@/lib/peran";
import { bkServer } from "@/lib/supabase/server";
import { KATEGORI, STATUS_SISWA, type Kategori } from "@/lib/layanan";
import { PanelBantuan } from "../PanelBantuan";
import { kirimPesan } from "../actions";

export default async function Percakapan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ baru?: string; krisis?: string; e?: string }> }) {
  const sesi = await ambilSesi();
  if (!sesi || !sesi.peran.includes("siswa")) redirect("/");
  const { id } = await params;
  const { baru, krisis, e } = await searchParams;
  const sb = await bkServer();
  const [{ data: t }, { data: pesan }] = await Promise.all([
    sb.from("tiket_konsultasi").select("*").eq("id", Number(id)).maybeSingle(),
    sb.from("pesan_tiket").select("id,pengirim,isi,dibuat_pada").eq("tiket_id", Number(id)).order("id").limit(500),
  ]);
  if (!t) notFound();
  const waktu = (d: string) => new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const merah = (t!.jalur === "merah" && t!.status !== "selesai") || krisis === "1";

  return (
    <>
      <h1>{KATEGORI[t!.kategori as Kategori]?.label}</h1>
      <p><span className="lencana">{STATUS_SISWA[t!.status]}</span></p>
      {baru && <div className="info">Ceritamu sudah terkirim ke guru BK. Terima kasih sudah berani bercerita.</div>}
      {e && <div className="galat" role="alert">{e}</div>}
      {merah && <PanelBantuan tegas />}
      {t!.jadwal_tatap_muka && (
        <div className="info"><strong>Guru BK mengajakmu bertemu langsung:</strong> {new Date(t!.jadwal_tatap_muka).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}{t!.tempat_tatap_muka ? `, di ${t!.tempat_tatap_muka}` : ""}.</div>
      )}

      <div className="percakapan" aria-live="polite">
        {(pesan ?? []).map((p: any) => {
          const saya = p.pengirim === sesi.user.id;
          return (
            <div key={p.id} className={saya ? "gelembung saya" : "gelembung guru"}>
              <small>{saya ? "Kamu" : "Guru BK"} · {waktu(p.dibuat_pada)}</small>
              <div style={{ whiteSpace: "pre-wrap" }}>{p.isi}</div>
            </div>
          );
        })}
      </div>

      <form action={kirimPesan} style={{ maxWidth: 640, marginTop: "1rem" }}>
        <input type="hidden" name="tiket" value={t!.id} />
        <label htmlFor="isi" className="kecil">{t!.status === "selesai" ? "Percakapan ini sudah selesai. Mengirim pesan akan membukanya kembali." : "Tulis balasan"}</label>
        <textarea id="isi" name="isi" rows={4} required maxLength={3000} style={{ width: "100%", padding: ".7rem", border: "1px solid var(--garis)", borderRadius: 6, font: "inherit", marginTop: ".3rem" }} />
        <button className="tombol tombol-auto" style={{ marginTop: ".5rem" }} type="submit">Kirim</button>
      </form>
      {!merah && <div style={{ marginTop: "1.5rem" }}><PanelBantuan /></div>}
    </>
  );
}
