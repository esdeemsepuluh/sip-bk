"use client";
import { useState } from "react";

/** Kolom kata sandi dengan tombol "Lihat" / "Sembunyikan". */
export function InputSandi({ id, name, autoComplete, required = true }: { id: string; name: string; autoComplete: string; required?: boolean }) {
  const [lihat, setLihat] = useState(false);
  return (
    <div className="kolom-sandi">
      <input id={id} name={name} type={lihat ? "text" : "password"} autoComplete={autoComplete} required={required} autoCapitalize="none" spellCheck={false} />
      <button type="button" className="lihat-sandi" onClick={() => setLihat((v) => !v)} aria-pressed={lihat} aria-label={lihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"}>
        {lihat ? "Sembunyikan" : "Lihat"}
      </button>
    </div>
  );
}
