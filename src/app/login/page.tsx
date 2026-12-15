import { FormMasuk } from "./FormMasuk";

export default async function Masuk({ searchParams }: { searchParams: Promise<{ sebagai?: string; e?: string }> }) {
  const { sebagai = "guru", e } = await searchParams;
  return <FormMasuk mode="campur" sebagai={sebagai} e={e} />;
}
