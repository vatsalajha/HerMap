import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BoardView } from "@/components/BoardView";
import { getTeam } from "@/server/live";
export const metadata: Metadata = { title: "Refill list", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Board({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTeam((await params).id);
  if (!t) notFound();
  return <main id="main" className="wrap page"><div className="stack"><p><Link href={`/campus/${t.id}`}>{t.name}</Link></p><h1>Refill list</h1></div><BoardView id={t.id} kept={t.kept} /></main>;
}
