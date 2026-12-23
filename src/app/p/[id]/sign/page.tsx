import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Print } from "@/components/Print";
import { origin, Sign } from "@/components/Sign";
import { placeName } from "@/core/place";
import { find } from "@/server/live";
export const metadata: Metadata = { title: "Print a sign", robots: { index: false } };
export default async function SignPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await find((await params).id);
  if (!p || p.kind === "building") notFound();
  return (
    <main id="main" className="wrap page"><div className="two">
      <Sign place={p} base={await origin()} />
      <div className="stack noprint"><p><Link href={`/p/${p.id}`}>{placeName(p)}</Link></p><h1>A sign for the wall</h1><p className="big">Put it next to the dispenser or inside a stall door. A scan opens one page with large buttons, in the visitor&apos;s own language.</p><p>Ask whoever runs the restroom before you put it up. It prints on A5 paper.</p><div><Print text="Print the sign" /></div></div>
    </div></main>
  );
}
