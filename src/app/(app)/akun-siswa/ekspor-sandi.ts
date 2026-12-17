// Ekspor daftar sandi awal: cetak tabel, cetak potongan, dan Excel (.xlsx tanpa pustaka tambahan).
import type { Acak } from "./actions";

const urutkan = (b: Acak[]) => [...b].sort((a, c) => a.rombel.localeCompare(c.rombel, "id", { numeric: true }) || a.nama.localeCompare(c.nama, "id"));
const perRombel = (b: Acak[]) => {
  const m = new Map<string, Acak[]>();
  urutkan(b).forEach((x) => m.set(x.rombel, [...(m.get(x.rombel) ?? []), x]));
  return [...m.entries()];
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

const CATATAN = "Rahasia. Masuk dengan NISN dan kata sandi ini, lalu ganti kata sandi saat diminta (batas 31 hari). Akun yang sama berlaku di SIP-BK, SIMGUWA, dan SIMEKS.";

function bukaCetak(judul: string, css: string, isi: string) {
  const w = window.open("", "_blank");
  if (!w) { alert("Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini, lalu coba lagi."); return; }
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title><style>
    @page { size: A4; margin: 12mm; }
    body { font-family: Arial, sans-serif; color: #000; margin: 0; }
    .halaman { break-after: page; } .halaman:last-child { break-after: auto; }
    code, .sandi { font-family: "Courier New", monospace; font-weight: 700; letter-spacing: .5px; }
    ${css}</style></head><body>${isi}</body></html>`);
  w.document.close(); w.focus();
  setTimeout(() => w.print(), 300);
}

export function cetakTabel(baris: Acak[]) {
  const isi = perRombel(baris).map(([r, daftar]) => `
    <section class="halaman">
      <h2>Kata sandi awal akun siswa, rombel ${esc(r)}</h2>
      <p class="cat">SMK Negeri 10 Semarang. ${esc(CATATAN)}</p>
      <table><thead><tr><th style="width:9mm">No</th><th>Nama</th><th style="width:34mm">NISN</th><th style="width:40mm">Kata sandi awal</th></tr></thead>
      <tbody>${daftar.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.nama)}</td><td>${esc(x.nisn)}</td><td class="sandi">${esc(x.sandi)}</td></tr>`).join("")}</tbody></table>
    </section>`).join("");
  bukaCetak("Sandi awal siswa", `h2{font-size:14pt;margin:0 0 2mm} .cat{font-size:9pt;margin:0 0 4mm}
    table{width:100%;border-collapse:collapse;font-size:10.5pt} thead{display:table-header-group} tr{break-inside:avoid}
    th,td{border:1px solid #000;padding:2.2mm 2.5mm;text-align:left} th{background:#e8e8e8}`, isi);
}

export function cetakPotongan(baris: Acak[]) {
  const isi = perRombel(baris).map(([r, daftar]) => `
    <section class="halaman"><div class="kisi">${daftar.map((x) => `
      <div class="kartu">
        <div class="ats">SIP-BK, SIMGUWA, SIMEKS &middot; SMKN 10 Semarang</div>
        <div class="nm">${esc(x.nama)}</div><div class="rb">Rombel ${esc(r)}</div>
        <div class="br"><span>NISN (nama pengguna)</span><b>${esc(x.nisn)}</b></div>
        <div class="br"><span>Kata sandi awal</span><b class="sandi">${esc(x.sandi)}</b></div>
        <div class="ket">Ganti kata sandi saat masuk pertama kali (maks. 31 hari). Jangan dibagikan.</div>
      </div>`).join("")}</div></section>`).join("");
  bukaCetak("Potongan sandi awal siswa", `.kisi{display:grid;grid-template-columns:1fr 1fr;gap:0}
    .kartu{border:1px dashed #555;padding:4mm 5mm;height:55mm;box-sizing:border-box;break-inside:avoid;display:flex;flex-direction:column;gap:1.2mm}
    .ats{font-size:7.5pt;color:#444} .nm{font-weight:700;font-size:11.5pt} .rb{font-size:9.5pt}
    .br{display:flex;justify-content:space-between;align-items:baseline;font-size:9pt;border-bottom:1px solid #ccc;padding-bottom:.8mm}
    .br b{font-size:12pt} .ket{font-size:7.5pt;color:#333;margin-top:auto}`, isi);
}

// ---------- Excel (.xlsx) ----------
const enc = new TextEncoder();
const TABEL_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (d: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = TABEL_CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function zipSimpan(berkas: [string, string][]): Uint8Array {
  const bagian: Uint8Array[] = []; const pusat: Uint8Array[] = []; let ofs = 0;
  for (const [nama, isi] of berkas) {
    const n = enc.encode(nama), d = enc.encode(isi), c = crc32(d);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint32(14, c, true); lh.setUint32(18, d.length, true); lh.setUint32(22, d.length, true); lh.setUint16(26, n.length, true);
    bagian.push(new Uint8Array(lh.buffer), n, d);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint32(16, c, true); ch.setUint32(20, d.length, true); ch.setUint32(24, d.length, true); ch.setUint16(28, n.length, true); ch.setUint32(42, ofs, true);
    pusat.push(new Uint8Array(ch.buffer), n);
    ofs += 30 + n.length + d.length;
  }
  const ukPusat = pusat.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, berkas.length, true); e.setUint16(10, berkas.length, true); e.setUint32(12, ukPusat, true); e.setUint32(16, ofs, true);
  const semua = [...bagian, ...pusat, new Uint8Array(e.buffer)];
  const out = new Uint8Array(semua.reduce((a, b) => a + b.length, 0)); let p = 0;
  semua.forEach((b) => { out.set(b, p); p += b.length; });
  return out;
}

const xe = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const sel = (r: string, v: string, gaya = 0) => `<c r="${r}" t="inlineStr"${gaya ? ` s="${gaya}"` : ""}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;

function lembar(daftar: Acak[], denganRombel: boolean) {
  const kol = denganRombel ? ["Rombel", "Nama", "NISN", "Kata sandi awal"] : ["No", "Nama", "NISN", "Kata sandi awal"];
  const huruf = "ABCD";
  const baris = [`<row r="1">${kol.map((k, i) => sel(huruf[i] + "1", k, 1)).join("")}</row>`];
  daftar.forEach((x, i) => {
    const r = i + 2;
    const sel1 = denganRombel ? sel(`A${r}`, x.rombel) : sel(`A${r}`, String(i + 1));
    baris.push(`<row r="${r}">${sel1}${sel(`B${r}`, x.nama)}${sel(`C${r}`, x.nisn)}${sel(`D${r}`, x.sandi)}</row>`);
  });
  const lebar = denganRombel ? [12, 38, 14, 20] : [6, 38, 14, 20];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${baris.join("")}</sheetData></worksheet>`;
}

export function unduhExcel(baris: Acak[], nama = "sandi-awal-siswa.xlsx") {
  const grup = perRombel(baris);
  const dipakai = new Set<string>();
  const namaSheet = (r: string) => {
    let n = r.replace(/[\[\]:*?/\\]/g, "-").slice(0, 28) || "Rombel"; let k = n, i = 2;
    while (dipakai.has(k.toLowerCase())) k = `${n.slice(0, 26)}-${i++}`;
    dipakai.add(k.toLowerCase()); return k;
  };
  const sheets: { nama: string; xml: string }[] = [{ nama: namaSheet("Semua rombel"), xml: lembar(urutkan(baris), true) }, ...grup.map(([r, d]) => ({ nama: namaSheet(r), xml: lembar(d, false) }))];
  const berkas: [string, string][] = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xe(s.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, s.xml]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([zipSimpan(berkas) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  a.download = nama; a.click();
}
