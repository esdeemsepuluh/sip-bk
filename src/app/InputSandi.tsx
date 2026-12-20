"use client";
import { useState } from "react";

/** Kolom kata sandi dengan ikon mata di dalam kotak, sisi kanan. Gaya inline agar tidak bergantung pada CSS lain. */
export function InputSandi({ id, name, autoComplete, required = true }: { id: string; name: string; autoComplete: string; required?: boolean }) {
  const [lihat, setLihat] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <input id={id} name={name} type={lihat ? "text" : "password"} autoComplete={autoComplete} required={required} autoCapitalize="none" spellCheck={false}
        style={{ width: "100%", boxSizing: "border-box", paddingRight: "2.8rem" }} />
      <button type="button" onClick={() => setLihat((v) => !v)} aria-pressed={lihat} aria-label={lihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"} title={lihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
        style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", width: 36, height: 36, display: "grid", placeItems: "center", border: 0, background: "transparent", color: "#4d4a72", borderRadius: 8, cursor: "pointer", padding: 0 }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {lihat ? (
            <>
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
              <path d="M1 1l22 22" />
            </>
          ) : (
            <>
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
}
