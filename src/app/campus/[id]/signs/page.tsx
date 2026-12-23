import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Print } from "@/components/Print";
import { origin, Sign } from "@/components/Sign";
import { addedTo, getTeam } from "@/server/live";
export const metadata: Metadata = { title: "Print signs", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Signs({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTeam((await params).id);
  if (!t) notFound();
  const spots = (await addedTo(t.id)).sort((a, b) => (a.insideName ?? "").localeCompare(b.insideName ?? "")), base = await origin();
  return <main id="main" className="wrap page"><div className="stack noprint"><p><Link href={`/campus/${t.id}`}>{t.name}</Link></p><h1>{spots.length === 1 ? "One sign" : `${spots.length} signs`}</h1><p className="measure">One for each restroom, on A5 paper. Ask the people who run the building before you put them up.</p>{spots.length > 0 && <div><Print text="Print all" /></div>}</div><div className="signs">{spots.map((s) => <Sign key={s.id} place={s} base={base} />)}</div></main>;
}
