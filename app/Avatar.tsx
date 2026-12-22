import { urlFoto, inisial, type JenisFoto } from "@/lib/foto/url";

// Foto bulat kecil (thumbnail) atau inisial bila belum ada foto. Aman dipakai di server maupun client component.
export function Avatar({ jenis, id, versi, nama, ukuran = 40, sebaris = false }: {
  jenis: JenisFoto; id?: string | null; versi?: number | null; nama: string; ukuran?: number; sebaris?: boolean;
}) {
  // sebaris: dipakai di tengah teks (di samping nama), sejajar dengan huruf.
  const gaya = { width: ukuran, height: ukuran, borderRadius: "50%", flex: "none", ...(sebaris ? { verticalAlign: "middle", marginRight: ".45rem" } : {}) } as const;
  if (id && versi && versi > 0)
    return <img src={urlFoto(jenis, id, versi, "thumb")} alt="" width={ukuran} height={ukuran} loading="lazy" decoding="async"
      style={{ ...gaya, objectFit: "cover", background: "#e9e8f5" }} />;
  return <span aria-hidden="true" style={{ ...gaya, display: "inline-grid", placeItems: "center", background: "#e9e8f5", color: "#4a4780", fontWeight: 700, fontSize: ukuran * 0.38 }}>{inisial(nama)}</span>;
}
