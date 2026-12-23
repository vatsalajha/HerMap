import { Suspense } from "react";
import { Finder } from "@/components/Finder";
import { totals } from "@/server/db";

export const dynamic = "force-dynamic";
export default function Home() {
  const t = totals();
  return <Suspense><Finder totals={{ places: t.places, sure: t.listed + t.paid }} /></Suspense>;
}
