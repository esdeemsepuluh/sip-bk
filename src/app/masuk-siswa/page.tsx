import { FormMasuk } from "../login/FormMasuk";

// Halaman masuk khusus siswa (hanya NISN dan kata sandi). Dipasang di portal siswa.
// Halaman /login tetap menampilkan masuk lengkap (guru dan siswa).
export default async function MasukSiswa({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return <FormMasuk mode="siswa" e={e} />;
}
