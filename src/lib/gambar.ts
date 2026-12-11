// Pemeriksaan gambar dari byte aslinya (bukan dari nama file): hanya PNG dan JPEG.
export type InfoGambar = { mime: "image/png" | "image/jpeg"; lebar: number; tinggi: number };

export function periksaGambar(b: Buffer): InfoGambar | null {
  if (b.length > 24 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) && b.subarray(12, 16).toString() === "IHDR")
    return { mime: "image/png", lebar: b.readUInt32BE(16), tinggi: b.readUInt32BE(20) };
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { mime: "image/jpeg", tinggi: b.readUInt16BE(i + 5), lebar: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}
