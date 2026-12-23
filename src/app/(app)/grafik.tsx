import "./dasbor.css";
import type { PecahJK } from "@/lib/dasbor";

// Diagram sederhana berbasis SVG/CSS (tanpa pustaka tambahan, tanpa JavaScript di browser).
export const WARNA = { L: "var(--aksen)", P: "var(--emas)", "?": "#b9b8cc" } as const;
const id = (n: number) => n.toLocaleString("id-ID");
const tot = (p: PecahJK) => p.L + p.P + p["?"];

export function Kpi({ nilai, label, ket, nada }: { nilai: string | number; label: string; ket?: string; nada?: "merah" | "hijau" }) {
  return (
    <div className={`dsb-kpi${nada ? " " + nada : ""}`}>
      <div className="dsb-kpi-nilai">{typeof nilai === "number" ? id(nilai) : nilai}</div>
      <div className="dsb-kpi-label">{label}</div>
      {ket && <div className="dsb-kpi-ket">{ket}</div>}
    </div>
  );
}

export function Kartu({ judul, ket, children }: { judul: string; ket?: string; children: React.ReactNode }) {
  return (
    <section className="dsb-kartu">
      <h3>{judul}</h3>
      {ket && <p className="dsb-ket">{ket}</p>}
      {children}
    </section>
  );
}

export function LegendaJK({ p }: { p?: PecahJK }) {
  return (
    <div className="dsb-legenda" aria-hidden="true">
      <span><i style={{ background: WARNA.L }} />Laki-laki{p ? ` (${id(p.L)})` : ""}</span>
      <span><i style={{ background: WARNA.P }} />Perempuan{p ? ` (${id(p.P)})` : ""}</span>
      {p && p["?"] > 0 && <span><i style={{ background: WARNA["?"] }} />Belum diisi ({id(p["?"])})</span>}
    </div>
  );
}

/** Cincin proporsi. `tengah` = teks besar di tengah. */
export function Cincin({ bagian, tengah, sub, ringkas }: { bagian: { label: string; nilai: number; warna: string }[]; tengah: string; sub?: string; ringkas: string }) {
  const total = bagian.reduce((a, b) => a + b.nilai, 0);
  const R = 42, K = 2 * Math.PI * R;
  let mulai = 0;
  return (
    <div className="dsb-cincin">
      <svg viewBox="0 0 100 100" role="img" aria-label={ringkas}>
        <circle cx="50" cy="50" r={R} fill="none" stroke="#eceafa" strokeWidth="14" />
        {total > 0 && bagian.filter((b) => b.nilai > 0).map((b) => {
          const panjang = (b.nilai / total) * K;
          const el = <circle key={b.label} cx="50" cy="50" r={R} fill="none" stroke={b.warna} strokeWidth="14" strokeDasharray={`${panjang} ${K - panjang}`} strokeDashoffset={-mulai} transform="rotate(-90 50 50)" />;
          mulai += panjang;
          return el;
        })}
        <text x="50" y={sub ? 49 : 55} textAnchor="middle" className="dsb-cincin-besar">{tengah}</text>
        {sub && <text x="50" y="63" textAnchor="middle" className="dsb-cincin-kecil">{sub}</text>}
      </svg>
      <ul className="dsb-cincin-daftar">
        {bagian.map((b) => (
          <li key={b.label}><i style={{ background: b.warna }} />{b.label}<b>{id(b.nilai)}</b>{total > 0 && <span> · {Math.round((b.nilai / total) * 100)}%</span>}</li>
        ))}
      </ul>
    </div>
  );
}

/** Batang mendatar bertumpuk laki-laki/perempuan untuk beberapa baris. */
export function BatangJK({ baris }: { baris: { label: string; n: PecahJK }[] }) {
  const maks = Math.max(1, ...baris.map((b) => tot(b.n)));
  return (
    <ul className="dsb-batang">
      {baris.map((b) => {
        const t = tot(b.n);
        return (
          <li key={b.label} aria-label={`${b.label}: ${t} (laki-laki ${b.n.L}, perempuan ${b.n.P})`}>
            <span className="dsb-batang-label">{b.label}</span>
            <span className="dsb-batang-jalur">
              <span className="dsb-batang-isi" style={{ width: `${(t / maks) * 100}%` }}>
                {(["L", "P", "?"] as const).map((k) => b.n[k] > 0 && <span key={k} style={{ flex: b.n[k], background: WARNA[k] }} />)}
              </span>
            </span>
            <span className="dsb-batang-n">{id(t)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Tahapan berurutan (mis. rujukan: terkirim → selesai) dengan bar relatif terhadap total dan persen. */
export function Tahapan({ langkah, akhirHijau = true }: { langkah: { label: string; n: number }[]; akhirHijau?: boolean }) {
  const total = langkah.reduce((a, b) => a + b.n, 0);
  const maks = Math.max(1, ...langkah.map((l) => l.n));
  return (
    <ol className="dsb-tahap">
      {langkah.map((l, i) => {
        const akhir = i === langkah.length - 1;
        return (
          <li key={l.label}>
            <span className="dsb-tahap-no">{i + 1}</span>
            <span className="dsb-tahap-isi">
              <span className="dsb-tahap-baris"><span>{l.label}</span><b>{id(l.n)}{total > 0 && <small> · {Math.round((l.n / total) * 100)}%</small>}</b></span>
              <span className="dsb-tahap-jalur"><span style={{ width: `${(l.n / maks) * 100}%`, background: akhir && akhirHijau ? "var(--hijau)" : "var(--aksen)" }} /></span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function KolomTren({ seri }: { seri: { label: string; n: number }[] }) {
  const maks = Math.max(1, ...seri.map((s) => s.n));
  return (
    <div className="dsb-tren" role="img" aria-label={`Konsultasi masuk per minggu: ${seri.map((s) => `${s.label} ${s.n}`).join(", ")}`}>
      {seri.map((s) => (
        <div key={s.label} className="dsb-tren-kol">
          <span className="dsb-tren-n">{s.n}</span>
          <span className="dsb-tren-batang" style={{ height: `${Math.max(4, (s.n / maks) * 100)}%` }} />
          <span className="dsb-tren-label">{s.label}</span>
        </div>
      ))}
    </div>
  );
}
