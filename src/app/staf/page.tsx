import { FormMasuk } from "../login/FormMasuk";

// Pintu masuk guru dan staf (tidak ditautkan dari portal siswa).
export default async function MasukStaf({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return <FormMasuk mode="guru" e={e} />;
}
