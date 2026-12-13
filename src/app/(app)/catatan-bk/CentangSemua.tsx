"use client";
export function CentangSemua({ target }: { target: string }) {
  return (
    <label className="kecil" style={{ display: "block", marginBottom: ".4rem" }}>
      <input type="checkbox" onChange={(e) => document.querySelectorAll<HTMLInputElement>(`input[name="${target}"]`).forEach((c) => (c.checked = e.target.checked))} /> Pilih semua
    </label>
  );
}
