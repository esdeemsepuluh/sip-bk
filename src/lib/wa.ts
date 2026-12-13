// Nomor WhatsApp Indonesia -> format internasional tanpa "+": 08xx -> 628xx. null bila tidak valid.
export function normalisasiWa(input: string): string | null {
  let d = String(input ?? "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d) ? d : null;
}
export const urlWa = (no: string, pesan: string) => `https://wa.me/${no}?text=${encodeURIComponent(pesan)}`;
export const tampilWa = (no: string) => "0" + no.slice(2);
