import type { Metadata } from "next";
import { AddForm } from "@/components/AddForm";
export const metadata: Metadata = { title: "Add a restroom" };
export default async function Add({ searchParams }: { searchParams: Promise<{ at?: string }> }) {
  const [a, b] = ((await searchParams).at ?? "").split(",").map(Number), start = Number.isFinite(a) && Number.isFinite(b) ? { lat: a!, lon: b! } : undefined;
  return <main id="main" className="wrap page" style={{ maxWidth: 680 }}><div className="stack"><h1>Add a restroom</h1><p className="big">Only add places that people may walk into: a library, a station, a café that does not mind. Never a home.</p></div><AddForm start={start} /></main>;
}
