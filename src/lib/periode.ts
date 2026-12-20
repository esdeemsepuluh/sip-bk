// Rentang periode ajaran untuk kartu kehadiran. Tanggal bisa diatur admin (pengaturan_sekolah.ta_mulai / semester_mulai);
// bila belum diatur, dipakai perkiraan: T.A. mulai 1 Juli, semester ganjil mulai 1 Juli, genap mulai 1 Januari.
export const hariIni = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

export function periodeAjaran(p: { ta_mulai?: string | null; semester_mulai?: string | null } | null | undefined, today = hariIni()) {
  const th = Number(today.slice(0, 4)), bln = Number(today.slice(5, 7));
  const tahunAwal = bln >= 7 ? th : th - 1;
  const taDefault = `${tahunAwal}-07-01`;
  const smtDefault = bln >= 7 ? `${th}-07-01` : `${th}-01-01`;
  const ta = p?.ta_mulai || taDefault;
  let smt = p?.semester_mulai || smtDefault;
  if (smt < ta) smt = ta;
  return { ta, smt, diatur: !!(p?.ta_mulai && p?.semester_mulai) };
}
