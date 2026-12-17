"use client";
import { useState } from "react";

// Kolom kata sandi dengan tombol "lihat". Tetap bekerja di dalam <form action={...}> server action.
export function KolomSandi({ id, name, autoComplete, minLength }: { id: string; name: string; autoComplete: "current-password" | "new-password"; minLength?: number }) {
  const [lihat, setLihat] = useState(false);
  return (
    <div className="sandi-bungkus">
      <input
        id={id} name={name} type={lihat ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} required
        autoCapitalize="none" autoCorrect="off" spellCheck={false}
      />
      <button
        type="button" className="sandi-mata" onClick={() => setLihat((v) => !v)}
        aria-label={lihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"} aria-pressed={lihat} title={lihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
      >
        {lihat ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" /><path d="M1 1l22 22" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
