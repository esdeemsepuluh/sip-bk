import { bkServer } from "@/lib/supabase/server";
import { ambilDasbor } from "@/lib/dasbor";
import { PapanDasbor } from "./PapanDasbor";

// Mengambil data dengan sesi pengguna (RLS membatasi isinya sesuai wewenang peran), lalu menampilkannya.
export async function DasborStaf({ peranLabel }: { peranLabel: string }) {
  return <PapanDasbor d={await ambilDasbor(await bkServer())} peranLabel={peranLabel} />;
}
