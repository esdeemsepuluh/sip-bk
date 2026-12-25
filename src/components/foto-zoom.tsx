'use client'

import { useEffect, useState } from 'react'

const LAMA_MS = 3000

// Ketuk foto mana pun (dari /api/foto/) untuk memperbesarnya selama 3 detik. Cukup dipasang sekali di layout.
export function FotoZoom() {
  const [src, setSrc] = useState<{ url: string; ke: number } | null>(null)
  useEffect(() => {
    const klik = (e: MouseEvent) => {
      const img = e.target
      if (!(img instanceof HTMLImageElement)) return
      const alamat = img.getAttribute('src') ?? ''
      // Foto yang sekaligus tombol (menu akun, ganti foto) diberi data-tanpa-zoom.
      if (!alamat.startsWith('/api/foto/') || img.hasAttribute('data-tanpa-zoom')) return
      // Jangan sampai ketukan pada foto ikut mencentang siswa atau membuka baris.
      e.preventDefault()
      e.stopPropagation()
      setSrc({ url: alamat.replace('u=thumb', 'u=foto'), ke: Date.now() })
    }
    document.addEventListener('click', klik, true)
    return () => document.removeEventListener('click', klik, true)
  }, [])
  useEffect(() => {
    if (!src) return
    const t = setTimeout(() => setSrc(null), LAMA_MS)
    return () => clearTimeout(t)
  }, [src])
  if (!src) return null
  return (
    <div role="dialog" aria-label="Foto diperbesar" onClick={() => setSrc(null)} style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,.8)', padding: 24 }}>
      <img data-zoom src={src.url} alt="Foto diperbesar" style={{ pointerEvents: 'none', width: '100%', maxWidth: 320, maxHeight: '75vh', objectFit: 'contain', borderRadius: 24 }} />
    </div>
  )
}
